/**
 * POST /api/wholesale-access
 * Registra los datos del comercio/revendedor en la base (wholesale_leads)
 * y, solo tras validar los datos obligatorios, desbloquea y entrega:
 *  - leadId + wholesaleToken (HMAC) para autorizar pedidos mayoristas
 *  - Lista oficial de precios y presentaciones mayoristas (+10 kg)
 */
import { WHOLESALE_PACKS } from '../lib/catalog.js';
import {
  generateLeadId,
  readJsonBody,
  sendJson,
  signWholesaleToken,
  validateWholesaleLeadInput
} from '../lib/security.js';
import { createWholesaleLead } from '../lib/store.js';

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

  const validation = validateWholesaleLeadInput(body);
  if (!validation.ok) {
    return sendJson(res, 400, { error: validation.error });
  }

  const leadId = generateLeadId();
  const wholesaleToken = signWholesaleToken(leadId);

  try {
    const saved = await createWholesaleLead({
      id: leadId,
      ...validation.lead
    });

    return sendJson(res, 201, {
      leadId: saved.id,
      wholesaleToken,
      business: {
        firstName: saved.first_name,
        lastName: saved.last_name,
        businessName: saved.business_name,
        businessType: saved.business_type,
        phone: saved.phone,
        email: saved.email,
        barrio: saved.barrio,
        cuit: saved.cuit,
        socialOrAddress: saved.social_or_address
      },
      packs: WHOLESALE_PACKS
    });
  } catch (err) {
    console.error('[wholesale-access] Error guardando lead:', err);
    return sendJson(res, 500, {
      error: 'No pudimos registrar tu comercio en este momento. Intentá nuevamente en unos segundos.'
    });
  }
}
