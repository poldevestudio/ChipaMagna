/**
 * POST /api/create-order
 * 1. Valida estrictamente ítems, modalidad, barrio y datos del cliente.
 * 2. Calcula el total EXCLUSIVAMENTE desde el catálogo oficial del servidor.
 * 3. Guarda el pedido en estado `pending` con token opaco anti-enumeración.
 * 4. Crea la Preferencia de Mercado Pago Checkout Pro y devuelve `checkoutUrl`.
 */
import {
  generateOrderId,
  generateStatusToken,
  readJsonBody,
  sendJson,
  validateAndBuildOrderDraft
} from '../lib/security.js';
import { createOrder, updateOrder } from '../lib/store.js';
import { createCheckoutPreference } from '../lib/mercadopago.js';

function resolveBaseUrl(req) {
  const raw = String(process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  if (raw) {
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Solicitud demasiado grande.' });
    }
    return sendJson(res, 400, { error: 'El cuerpo de la solicitud no es un JSON válido.' });
  }

  const validation = validateAndBuildOrderDraft(body);
  if (!validation.ok) {
    return sendJson(res, 400, { error: validation.error });
  }

  const orderId = generateOrderId();
  const statusToken = generateStatusToken();
  const baseUrl = resolveBaseUrl(req);

  try {
    const order = await createOrder({
      id: orderId,
      status: 'pending',
      status_token: statusToken,
      ...validation.draft,
      mp_preference_id: null,
      mp_payment_id: null,
      mp_payment_status: null,
      paid_at: null,
      owner_notified_at: null
    });

    const accessToken = process.env.MP_ACCESS_TOKEN || '';
    const allowLocalSim = process.env.ALLOW_LOCAL_PAYMENT_SIMULATION === 'true' && process.env.VERCEL !== '1';

    if (!accessToken) {
      if (allowLocalSim) {
        const simUrl = `${baseUrl}/gracias.html?order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(statusToken)}&sim=1`;
        return sendJson(res, 201, {
          orderId: order.id,
          statusToken,
          totalArs: order.total_ars,
          checkoutUrl: simUrl,
          mode: 'local_simulation'
        });
      }

      return sendJson(res, 503, {
        error: 'La pasarela de Mercado Pago todavía no tiene credenciales configuradas en el servidor.'
      });
    }

    const pref = await createCheckoutPreference({
      order,
      baseUrl,
      accessToken
    });

    await updateOrder(order.id, { mp_preference_id: pref.preferenceId });

    return sendJson(res, 201, {
      orderId: order.id,
      statusToken,
      totalArs: order.total_ars,
      checkoutUrl: pref.checkoutUrl,
      mode: 'mercadopago'
    });
  } catch (err) {
    console.error('[create-order] Error:', err);
    return sendJson(res, 500, {
      error: 'No pudimos iniciar el pago en este momento. Intentá nuevamente en unos segundos.'
    });
  }
}
