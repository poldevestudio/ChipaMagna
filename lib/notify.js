/**
 * ============================================================================
 * CHIPÁ MAGNA · NOTIFICACIONES DE RESPALDO A LA DUEÑA (SOLO PAGOS VERIFICADOS)
 * ============================================================================
 * Se dispara EXCLUSIVAMENTE desde el webhook cuando un pedido pasa a estado PAID.
 * Garantiza que la dueña se entere del pedido pago incluso si el cliente cierra
 * el navegador antes de tocar el botón de WhatsApp en gracias.html.
 */
import { formatARS } from './catalog.js';

function buildCustomerWaLink(phone, order) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('54') ? digits : `549${digits}`;
  const greeting = `¡Hola ${order.customer_name}! 🧀 Recibimos tu pago del pedido #${order.id} de Chipá Magna. ¿Qué día y franja horaria te queda bien para coordinar la entrega?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(greeting)}`;
}

function buildOwnerSummaryText(order) {
  const itemsText = order.items
    .map((i) => `• ${i.qty} × ${i.name} (${i.weight}) — ${formatARS(i.subtotal)}`)
    .join('\n');

  const deliveryText = order.delivery_mode === 'envio'
    ? `Envío en CABA (${order.barrio}) · envío a coordinar/abonar aparte`
    : 'Retiro a coordinar en CABA';

  const waClient = buildCustomerWaLink(order.customer_phone, order);
  const fullName = [order.customer_name, order.customer_lastname].filter(Boolean).join(' ');

  return [
    order.has_wholesale
      ? `🧀 NUEVO PEDIDO MAYORISTA PAGO #${order.id}`
      : `🧀 NUEVO PEDIDO PAGO #${order.id}`,
    '',
    `Cliente: ${fullName}`,
    order.business_name ? `Comercio: ${order.business_name}${order.business_type ? ` (${order.business_type})` : ''}` : null,
    order.business_cuit ? `CUIT/CUIL: ${order.business_cuit}` : null,
    order.business_social ? `IG / Dirección: ${order.business_social}` : null,
    order.customer_email ? `Email: ${order.customer_email}` : null,
    `WhatsApp cliente: ${order.customer_phone}`,
    `Formato: ${order.format}`,
    `Entrega: ${deliveryText}`,
    order.note ? `Nota: ${order.note}` : null,
    '',
    'Detalle:',
    itemsText,
    '',
    `Total cobrado (productos): ${formatARS(order.total_ars)} (~${order.total_units} chipás)`,
    order.mp_payment_id ? `Operación Mercado Pago: #${order.mp_payment_id}` : null,
    waClient ? `\nEscribirle al cliente por WhatsApp:\n${waClient}` : null
  ].filter(Boolean).join('\n');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendResendEmail(order) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL_TO;
  const from = process.env.NOTIFY_EMAIL_FROM || 'Chipá Magna <onboarding@resend.dev>';
  if (!apiKey || !to) return { channel: 'email', sent: false, reason: 'not_configured' };

  const waClient = buildCustomerWaLink(order.customer_phone, order);
  const itemsHtml = order.items
    .map(
      (i) => `<li><strong>${i.qty} × ${escapeHtml(i.name)} (${escapeHtml(i.weight)})</strong> — ${escapeHtml(formatARS(i.subtotal))}</li>`
    )
    .join('');

  const deliveryText = order.delivery_mode === 'envio'
    ? `Envío en CABA (${escapeHtml(order.barrio)}) — envío a coordinar/abonar aparte`
    : 'Retiro a coordinar en CABA';

  const fullName = [order.customer_name, order.customer_lastname].filter(Boolean).join(' ');
  const html = `
    <div style="font-family: sans-serif; color: #3B1E13; max-width: 560px; margin: 0 auto; background: #FDF6E8; padding: 24px; border-radius: 16px; border: 2px solid #C8431B;">
      <h2 style="margin-top: 0; color: #5A1C0A;">🧀 Nuevo pedido ${order.has_wholesale ? 'MAYORISTA ' : ''}pago #${escapeHtml(order.id)}</h2>
      <p><strong>Contacto:</strong> ${escapeHtml(fullName)} (${escapeHtml(order.customer_phone)})${order.customer_email ? `<br><strong>Email:</strong> ${escapeHtml(order.customer_email)}` : ''}</p>
      ${order.business_name ? `<p><strong>Comercio:</strong> ${escapeHtml(order.business_name)}${order.business_type ? ` (${escapeHtml(order.business_type)})` : ''}${order.business_cuit ? `<br><strong>CUIT/CUIL:</strong> ${escapeHtml(order.business_cuit)}` : ''}${order.business_social ? `<br><strong>IG / Dirección:</strong> ${escapeHtml(order.business_social)}` : ''}</p>` : ''}
      <p><strong>Formato:</strong> ${escapeHtml(order.format)}<br>
      <strong>Entrega:</strong> ${deliveryText}</p>
      ${order.note ? `<p><strong>Nota:</strong> ${escapeHtml(order.note)}</p>` : ''}
      <ul style="padding-left: 18px;">${itemsHtml}</ul>
      <p style="font-size: 18px;"><strong>Total abonado:</strong> ${escapeHtml(formatARS(order.total_ars))} <span style="font-size: 13px; color: #6F4C3C;">(~${order.total_units} chipás)</span></p>
      ${order.mp_payment_id ? `<p style="font-size: 13px; color: #6F4C3C;">Operación Mercado Pago: #${escapeHtml(order.mp_payment_id)}</p>` : ''}
      ${waClient ? `<p style="margin-top: 20px;"><a href="${waClient}" style="display:inline-block;background:#1F8A4C;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">Escribirle a ${escapeHtml(fullName)} por WhatsApp</a></p>` : ''}
    </div>
  `;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `${order.has_wholesale ? '[MAYORISTA] ' : ''}Nuevo pedido pago #${order.id} · ${order.customer_name}`,
      html,
      text: buildOwnerSummaryText(order)
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { channel: 'email', sent: false, reason: `http_${res.status}:${errText.slice(0, 120)}` };
  }
  return { channel: 'email', sent: true };
}

async function sendTelegramAlert(order) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return { channel: 'telegram', sent: false, reason: 'not_configured' };

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: buildOwnerSummaryText(order),
      disable_web_page_preview: true
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { channel: 'telegram', sent: false, reason: `http_${res.status}:${errText.slice(0, 120)}` };
  }
  return { channel: 'telegram', sent: true };
}

/**
 * Dispara todos los canales de respaldo configurados sin interrumpir el webhook.
 */
export async function notifyOwnerOrderPaid(order) {
  const results = await Promise.allSettled([
    sendResendEmail(order),
    sendTelegramAlert(order)
  ]);

  const summary = results.map((r) =>
    r.status === 'fulfilled' ? r.value : { sent: false, reason: r.reason?.message || 'unknown_error' }
  );

  console.info('[notifyOwnerOrderPaid]', order.id, JSON.stringify(summary));
  return summary;
}
