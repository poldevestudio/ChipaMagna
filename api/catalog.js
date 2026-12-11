/**
 * GET /api/catalog
 * Entrega ÚNICAMENTE el catálogo minorista público (los precios mayoristas
 * solo se revelan vía POST /api/wholesale-access tras registrar el comercio).
 */
import { BRAND_INFO, RETAIL_PACKS, VALID_BARRIOS, VALID_FORMATS, getWhatsAppPhone } from '../lib/catalog.js';
import { sendJson } from '../lib/security.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  const mpConfigured = Boolean(process.env.MP_ACCESS_TOKEN);
  const localSimEnabled = process.env.ALLOW_LOCAL_PAYMENT_SIMULATION === 'true' && process.env.VERCEL !== '1';

  return sendJson(res, 200, {
    brand: BRAND_INFO,
    whatsappPhone: getWhatsAppPhone(),
    paymentMode: mpConfigured ? 'mercadopago' : localSimEnabled ? 'local_simulation' : 'unconfigured',
    barrios: VALID_BARRIOS,
    formats: VALID_FORMATS,
    packs: RETAIL_PACKS
  });
}
