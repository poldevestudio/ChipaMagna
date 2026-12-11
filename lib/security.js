/**
 * ============================================================================
 * CHIPÁ MAGNA · SEGURIDAD, VALIDACIÓN DE PAYLOADS Y FIRMA DE WEBHOOKS MP
 * ============================================================================
 */
import crypto from 'node:crypto';
import {
  RETAIL_PACKS_BY_ID,
  VALID_BARRIOS,
  VALID_BUSINESS_TYPES,
  VALID_FORMATS,
  WHOLESALE_PACKS_BY_ID
} from './catalog.js';

const MAX_QTY_PER_ITEM = 20;
const MAX_TOTAL_PACKS = 40;
const MIN_WHOLESALE_KG = 10;

function getInternalSigningSecret() {
  const secret =
    process.env.MP_WEBHOOK_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.MP_ACCESS_TOKEN;

  if (secret) return secret;

  if (process.env.VERCEL === '1') {
    throw new Error('Falta una clave secreta de servidor para firmar tokens en producción.');
  }
  return 'chipamagna-local-dev-signing-key';
}

/**
 * Genera un ID legible y no secuencial con prefijo configurable (CM o WL).
 */
export function generatePrefixedId(prefix = 'CM') {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${yy}${mm}${dd}-${rand}`;
}

export function generateOrderId() {
  return generatePrefixedId('CM');
}

export function generateLeadId() {
  return generatePrefixedId('WL');
}

/**
 * Token criptográfico opaco por orden (impide enumerar pedidos ajenos).
 */
export function generateStatusToken() {
  return crypto.randomBytes(24).toString('hex');
}

/**
 * Firma y verifica un token HMAC ligado a un lead mayorista registrado.
 */
export function signWholesaleToken(leadId) {
  return crypto
    .createHmac('sha256', getInternalSigningSecret())
    .update(`wholesale:${leadId}`)
    .digest('hex');
}

export function verifyWholesaleToken(leadId, token) {
  if (!leadId || !token) return false;
  return safeEqual(signWholesaleToken(leadId), String(token));
}

/**
 * Comparación en tiempo constante para tokens y firmas HMAC.
 */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeText(value, maxLen = 180) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizePhone(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(0, 15);
}

export function sanitizeEmail(value) {
  return sanitizeText(value, 120).toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Valida el formulario de registro comercial obligatorio para desbloquear
 * los precios y el carrito mayorista (+10 kg).
 */
export function validateWholesaleLeadInput(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Completá los datos del comercio para continuar.' };
  }

  const firstName = sanitizeText(body.firstName, 60);
  const lastName = sanitizeText(body.lastName, 60);
  const businessName = sanitizeText(body.businessName, 100);
  const businessType = sanitizeText(body.businessType, 60);
  const phone = sanitizePhone(body.phone);
  const email = sanitizeEmail(body.email);
  const barrio = sanitizeText(body.barrio, 60);
  const cuit = sanitizeText(body.cuit, 20);
  const socialOrAddress = sanitizeText(body.socialOrAddress, 140);

  if (firstName.length < 2) {
    return { ok: false, error: 'Ingresá tu nombre.' };
  }
  if (lastName.length < 2) {
    return { ok: false, error: 'Ingresá tu apellido.' };
  }
  if (businessName.length < 2) {
    return { ok: false, error: 'Ingresá el nombre de tu comercio o emprendimiento.' };
  }
  if (!VALID_BUSINESS_TYPES.includes(businessType)) {
    return { ok: false, error: 'Seleccioná el rubro de tu comercio.' };
  }
  if (phone.length < 8) {
    return { ok: false, error: 'Ingresá un número de WhatsApp válido (mínimo 8 dígitos).' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Ingresá un correo electrónico válido.' };
  }
  if (!VALID_BARRIOS.includes(barrio)) {
    return { ok: false, error: 'Elegí el barrio de CABA donde está tu comercio.' };
  }

  return {
    ok: true,
    lead: {
      first_name: firstName,
      last_name: lastName,
      business_name: businessName,
      business_type: businessType,
      phone,
      email,
      barrio,
      cuit,
      social_or_address: socialOrAddress
    }
  };
}

/**
 * Valida estrictamente el payload de POST /api/create-order (tanto minorista
 * como mayorista) y calcula montos EXCLUSIVAMENTE desde el catálogo del servidor.
 */
export function validateAndBuildOrderDraft(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Solicitud inválida.' };
  }

  const orderType = body.orderType === 'wholesale' ? 'wholesale' : 'retail';
  const allowedPackMap = orderType === 'wholesale' ? WHOLESALE_PACKS_BY_ID : RETAIL_PACKS_BY_ID;

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, error: 'Sumá al menos un pack antes de continuar al pago.' };
  }

  const mergedQuantities = new Map();
  for (const raw of body.items) {
    if (!raw || typeof raw.id !== 'string') {
      return { ok: false, error: 'Formato de ítem inválido.' };
    }
    const pack = allowedPackMap.get(raw.id);
    if (!pack) {
      return {
        ok: false,
        error: orderType === 'wholesale'
          ? 'Seleccioná solo presentaciones del catálogo mayorista.'
          : 'El pack seleccionado no corresponde a la tienda minorista.'
      };
    }
    const qty = Number(raw.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      return { ok: false, error: `Cantidad inválida para ${pack.name} (entre 1 y ${MAX_QTY_PER_ITEM}).` };
    }
    mergedQuantities.set(pack.id, (mergedQuantities.get(pack.id) || 0) + qty);
  }

  let totalPacks = 0;
  let totalArs = 0;
  let totalUnits = 0;
  let totalKg = 0;
  const items = [];

  for (const [id, qty] of mergedQuantities.entries()) {
    const pack = allowedPackMap.get(id);
    if (qty > MAX_QTY_PER_ITEM) {
      return { ok: false, error: `Máximo ${MAX_QTY_PER_ITEM} unidades por presentación en un mismo pedido.` };
    }
    totalPacks += qty;
    const subtotal = qty * pack.price;
    totalArs += subtotal;
    totalUnits += qty * pack.yieldUnits;
    totalKg += qty * Number(pack.weightKg || 0);

    items.push({
      id: pack.id,
      name: pack.name,
      weight: pack.weight,
      qty,
      unit_price: pack.price,
      subtotal,
      yield_units: qty * pack.yieldUnits,
      is_wholesale: orderType === 'wholesale'
    });
  }

  if (totalPacks > MAX_TOTAL_PACKS) {
    return { ok: false, error: `Para pedidos mayores a ${MAX_TOTAL_PACKS} unidades, escribinos directo por WhatsApp.` };
  }

  if (orderType === 'wholesale' && totalKg < MIN_WHOLESALE_KG) {
    return { ok: false, error: `El pedido mayorista requiere un mínimo de ${MIN_WHOLESALE_KG} kg.` };
  }

  const deliveryMode = body.deliveryMode === 'retiro' ? 'retiro' : 'envio';
  const barrio = deliveryMode === 'envio' ? sanitizeText(body.barrio, 60) : '';
  if (deliveryMode === 'envio' && !VALID_BARRIOS.includes(barrio)) {
    return { ok: false, error: 'Elegí tu barrio de CABA para poder coordinar el envío.' };
  }

  const format = VALID_FORMATS.includes(body.format) ? body.format : VALID_FORMATS[0];
  const note = sanitizeText(body.note, 220);

  // Datos del comprador (minorista vs mayorista)
  if (orderType === 'wholesale') {
    const leadId = sanitizeText(body.leadId, 40);
    const wholesaleToken = sanitizeText(body.wholesaleToken, 128);
    if (!verifyWholesaleToken(leadId, wholesaleToken)) {
      return { ok: false, error: 'Primero registrá los datos de tu comercio para habilitar el pedido mayorista.' };
    }

    const leadCheck = validateWholesaleLeadInput({
      firstName: body.customer?.firstName,
      lastName: body.customer?.lastName,
      businessName: body.business?.name,
      businessType: body.business?.type,
      phone: body.customer?.phone,
      email: body.customer?.email,
      barrio: body.business?.barrio || barrio,
      cuit: body.business?.cuit,
      socialOrAddress: body.business?.socialOrAddress
    });
    if (!leadCheck.ok) {
      return { ok: false, error: leadCheck.error };
    }

    const l = leadCheck.lead;
    return {
      ok: true,
      draft: {
        order_type: 'wholesale',
        lead_id: leadId,
        items,
        total_ars: totalArs,
        total_units: totalUnits,
        has_wholesale: true,
        delivery_mode: deliveryMode,
        barrio: deliveryMode === 'envio' ? barrio : l.barrio,
        format,
        note,
        customer_name: l.first_name,
        customer_lastname: l.last_name,
        customer_phone: l.phone,
        customer_email: l.email,
        business_name: l.business_name,
        business_type: l.business_type,
        business_cuit: l.cuit,
        business_social: l.social_or_address
      }
    };
  }

  // Minorista
  const customerName = sanitizeText(body.customer?.name, 80);
  const customerPhone = sanitizePhone(body.customer?.phone);

  if (customerName.length < 2) {
    return { ok: false, error: 'Ingresá tu nombre para identificar el pedido.' };
  }
  if (customerPhone.length < 8) {
    return { ok: false, error: 'Ingresá un número de WhatsApp válido (mínimo 8 dígitos, ej: 11 5555-5555).' };
  }

  return {
    ok: true,
    draft: {
      order_type: 'retail',
      lead_id: null,
      items,
      total_ars: totalArs,
      total_units: totalUnits,
      has_wholesale: false,
      delivery_mode: deliveryMode,
      barrio,
      format,
      note,
      customer_name: customerName,
      customer_lastname: '',
      customer_phone: customerPhone,
      customer_email: '',
      business_name: '',
      business_type: '',
      business_cuit: '',
      business_social: ''
    }
  };
}

/**
 * Verifica la firma criptográfica x-signature de Mercado Pago Webhooks.
 */
export function verifyMercadoPagoSignature({ xSignature, xRequestId, dataId, secret }) {
  if (!secret || !xSignature || !dataId) {
    return { valid: false, reason: 'missing_signature_or_secret' };
  }

  const parts = {};
  for (const segment of String(xSignature).split(',')) {
    const [k, v] = segment.split('=').map((s) => s.trim());
    if (k && v) parts[k] = v;
  }

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) {
    return { valid: false, reason: 'malformed_x_signature' };
  }

  const tsNum = Number(ts);
  if (Number.isFinite(tsNum)) {
    const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
    const ageMs = Math.abs(Date.now() - tsMs);
    if (ageMs > 10 * 60 * 1000) {
      return { valid: false, reason: 'stale_timestamp' };
    }
  }

  const normalizedId = String(dataId).toLowerCase();
  const manifestParts = [`id:${normalizedId};`];
  if (xRequestId) manifestParts.push(`request-id:${String(xRequestId)};`);
  manifestParts.push(`ts:${ts};`);
  const manifest = manifestParts.join('');

  const expected = crypto
    .createHmac('sha256', secret)
    .update(manifest)
    .digest('hex');

  const isMatch = safeEqual(expected, v1.toLowerCase());
  return { valid: isMatch, reason: isMatch ? 'ok' : 'signature_mismatch' };
}

export function getQueryParam(req, name) {
  if (req.query && req.query[name] !== undefined) {
    return req.query[name];
  }
  try {
    const url = new URL(req.url, 'http://localhost');
    return url.searchParams.get(name);
  } catch {
    return null;
  }
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify(payload));
}

export async function readJsonBody(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}
