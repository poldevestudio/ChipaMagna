/**
 * POST /api/mp-webhook
 * Receptor oficial de notificaciones servidor-a-servidor de Mercado Pago.
 *
 * Controles de seguridad:
 *  1. Validación criptográfica HMAC-SHA256 del header `x-signature` (obligatoria en producción).
 *  2. Consulta directa a la API de Mercado Pago (`GET /v1/payments/{id}`) como fuente de verdad.
 *  3. Verificación de `external_reference`, moneda (`ARS`) y monto exacto contra la orden guardada.
 *  4. Idempotencia: evita duplicar notificaciones si Mercado Pago reintenta el webhook.
 *  5. Aviso de respaldo automático a la dueña (Email/Telegram) solo al acreditarse el pago.
 */
import { getQueryParam, readJsonBody, sendJson, verifyMercadoPagoSignature } from '../lib/security.js';
import { getOrderById, updateOrder } from '../lib/store.js';
import { fetchMercadoPagoPayment, mapMercadoPagoStatus } from '../lib/mercadopago.js';
import { notifyOwnerOrderPaid } from '../lib/notify.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Payload inválido.' });
  }

  const topic = body.type || body.topic || getQueryParam(req, 'type') || getQueryParam(req, 'topic') || '';
  const dataId = getQueryParam(req, 'data.id') || body.data?.id || body.id || '';

  // Ignorar notificaciones que no sean de pagos (responder 200 para evitar reintentos infinitos de MP)
  if (topic && topic !== 'payment') {
    return sendJson(res, 200, { received: true, ignored: topic });
  }

  if (!dataId) {
    return sendJson(res, 400, { error: 'Falta data.id del pago.' });
  }

  const webhookSecret = process.env.MP_WEBHOOK_SECRET || '';
  const isProd = process.env.VERCEL === '1';

  if (isProd && !webhookSecret) {
    console.error('[mp-webhook] Falta MP_WEBHOOK_SECRET en producción.');
    return sendJson(res, 500, { error: 'Webhook no configurado.' });
  }

  if (webhookSecret) {
    const sigCheck = verifyMercadoPagoSignature({
      xSignature: req.headers['x-signature'],
      xRequestId: req.headers['x-request-id'],
      dataId,
      secret: webhookSecret
    });

    if (!sigCheck.valid) {
      console.warn('[mp-webhook] Firma rechazada:', sigCheck.reason, 'dataId:', dataId);
      return sendJson(res, 401, { error: 'Firma de webhook inválida.' });
    }
  }

  const accessToken = process.env.MP_ACCESS_TOKEN || '';
  if (!accessToken) {
    return sendJson(res, 503, { error: 'MP_ACCESS_TOKEN no configurado.' });
  }

  try {
    const payment = await fetchMercadoPagoPayment({ paymentId: dataId, accessToken });
    const orderId = payment.external_reference;
    if (!orderId) {
      return sendJson(res, 200, { received: true, ignored: 'no_external_reference' });
    }

    const order = await getOrderById(orderId);
    if (!order) {
      console.warn('[mp-webhook] Orden no encontrada:', orderId);
      return sendJson(res, 200, { received: true, ignored: 'order_not_found' });
    }

    // Validación estricta de moneda y monto para evitar manipulaciones o descalces
    const paidAmount = Number(payment.transaction_amount);
    const currencyMatches = payment.currency_id === 'ARS';
    const amountMatches = Number.isFinite(paidAmount) && Math.abs(paidAmount - Number(order.total_ars)) < 0.01;

    if (!currencyMatches || !amountMatches) {
      console.error('[mp-webhook] Descalce de monto/moneda:', {
        orderId,
        expected: order.total_ars,
        paidAmount,
        currency: payment.currency_id
      });
      return sendJson(res, 200, { received: true, flagged: 'amount_or_currency_mismatch' });
    }

    const mappedStatus = mapMercadoPagoStatus(payment.status);

    // Idempotencia: si ya fue aprobada anteriormente, no degradar ni re-notificar
    if (order.status === 'paid' && mappedStatus === 'paid') {
      return sendJson(res, 200, { received: true, idempotent: true, status: 'paid' });
    }

    const patch = {
      status: mappedStatus,
      mp_payment_id: String(payment.id),
      mp_payment_status: String(payment.status || '')
    };

    if (mappedStatus === 'paid' && !order.paid_at) {
      patch.paid_at = payment.date_approved || new Date().toISOString();
    }

    const updatedOrder = await updateOrder(order.id, patch);

    // Notificar a la dueña únicamente en la primera transición confirmada a PAID
    if (mappedStatus === 'paid' && updatedOrder && !order.owner_notified_at) {
      await notifyOwnerOrderPaid(updatedOrder);
      await updateOrder(order.id, { owner_notified_at: new Date().toISOString() });
    }

    return sendJson(res, 200, {
      received: true,
      orderId: order.id,
      status: mappedStatus
    });
  } catch (err) {
    console.error('[mp-webhook] Error procesando pago:', err);
    // 500 indica a Mercado Pago que reintente con backoff si hubo falla transitoria
    return sendJson(res, 500, { error: 'Error interno procesando webhook.' });
  }
}
