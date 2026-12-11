/**
 * ============================================================================
 * CHIPÁ MAGNA · CLIENTE HTTP NATIVO PARA MERCADO PAGO CHECKOUT PRO
 * ============================================================================
 */

const MP_API_BASE = 'https://api.mercadopago.com';

/**
 * Crea una Preferencia de Mercado Pago Checkout Pro a partir de una orden ya
 * validada y calculada en el servidor.
 */
export async function createCheckoutPreference({ order, baseUrl, accessToken }) {
  if (!accessToken) {
    throw new Error('MP_ACCESS_TOKEN no está configurado.');
  }

  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const isHttps = cleanBase.startsWith('https://');
  const queryBase = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.status_token)}`;

  const payload = {
    items: order.items.map((item) => ({
      id: item.id,
      title: `${item.name} (${item.weight}) · Chipá Magna`,
      description: `Chipá artesanal · ${order.format}`,
      quantity: item.qty,
      currency_id: 'ARS',
      unit_price: Number(item.unit_price)
    })),
    payer: {
      name: order.customer_name,
      ...(order.customer_lastname ? { surname: order.customer_lastname } : {}),
      ...(order.customer_email ? { email: order.customer_email } : {})
    },
    external_reference: order.id,
    statement_descriptor: 'CHIPA MAGNA',
    back_urls: {
      success: `${cleanBase}/gracias.html?${queryBase}&hint=approved`,
      pending: `${cleanBase}/gracias.html?${queryBase}&hint=pending`,
      failure: `${cleanBase}/gracias.html?${queryBase}&hint=failure`
    },
    metadata: {
      order_id: order.id,
      delivery_mode: order.delivery_mode,
      barrio: order.barrio,
      format: order.format,
      has_wholesale: order.has_wholesale
    }
  };

  // Mercado Pago exige URLs HTTPS públicas para auto_return y notification_url
  if (isHttps) {
    payload.auto_return = 'approved';
    payload.notification_url = `${cleanBase}/api/mp-webhook?source_news=webhooks`;
  }

  const res = await fetch(`${MP_API_BASE}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': `pref-${order.id}`
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(`Mercado Pago preference error: ${msg}`);
  }

  const isSandbox = accessToken.startsWith('TEST-');
  const checkoutUrl = isSandbox ? (data.sandbox_init_point || data.init_point) : data.init_point;

  return {
    preferenceId: data.id,
    checkoutUrl
  };
}

/**
 * Consulta un pago real en la API de Mercado Pago (fuente de verdad del webhook).
 */
export async function fetchMercadoPagoPayment({ paymentId, accessToken }) {
  if (!accessToken) {
    throw new Error('MP_ACCESS_TOKEN no está configurado.');
  }

  const res = await fetch(`${MP_API_BASE}/v1/payments/${encodeURIComponent(String(paymentId))}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(`Mercado Pago payment lookup error: ${msg}`);
  }

  return data;
}

/**
 * Mapea el estado crudo de Mercado Pago al estado de dominio de Chipá Magna.
 */
export function mapMercadoPagoStatus(mpStatus) {
  switch (mpStatus) {
    case 'approved':
      return 'paid';
    case 'pending':
    case 'in_process':
    case 'authorized':
    case 'in_mediation':
      return 'pending_payment';
    case 'rejected':
    case 'cancelled':
    case 'refunded':
    case 'charged_back':
      return 'rejected';
    default:
      return 'pending_payment';
  }
}
