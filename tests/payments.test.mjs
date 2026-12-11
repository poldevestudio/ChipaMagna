import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  generateLeadId,
  generateOrderId,
  generateStatusToken,
  signWholesaleToken,
  validateAndBuildOrderDraft,
  validateWholesaleLeadInput,
  verifyMercadoPagoSignature,
  verifyWholesaleToken
} from '../lib/security.js';
import {
  buildVerifiedWhatsAppMessage,
  RETAIL_PACKS,
  WHOLESALE_PACKS
} from '../lib/catalog.js';

test('Catálogo separa packs minoristas públicos de cajas mayoristas exclusivas (+10 kg)', () => {
  assert.equal(RETAIL_PACKS.some((p) => p.isWholesale), false);
  assert.equal(WHOLESALE_PACKS.every((p) => p.isWholesale && p.weightKg >= 10), true);
});

test('validateAndBuildOrderDraft (minorista) recalcula precios en servidor y bloquea packs mayoristas', () => {
  const okRetail = validateAndBuildOrderDraft({
    orderType: 'retail',
    items: [{ id: 'clasica-1kg', qty: 2, price: 1, subtotal: 2 }],
    deliveryMode: 'envio',
    barrio: 'Palermo',
    format: 'Congeladas para hornear',
    customer: { name: 'Lucía Pérez', phone: '+54 9 11 5555-4444' },
    note: 'Para el sábado'
  });

  assert.equal(okRetail.ok, true);
  assert.equal(okRetail.draft.order_type, 'retail');
  assert.equal(okRetail.draft.total_ars, 15800 * 2);
  assert.equal(okRetail.draft.has_wholesale, false);

  const blockedMix = validateAndBuildOrderDraft({
    orderType: 'retail',
    items: [{ id: 'mayorista-10kg', qty: 1 }],
    deliveryMode: 'retiro',
    customer: { name: 'Lucía', phone: '1155554444' }
  });
  assert.equal(blockedMix.ok, false);
});

test('validateWholesaleLeadInput + token HMAC + validateAndBuildOrderDraft (mayorista)', () => {
  const leadRes = validateWholesaleLeadInput({
    firstName: 'Martín',
    lastName: 'González',
    businessName: 'Café Sur',
    businessType: 'Cafetería de especialidad',
    phone: '11 4444-3333',
    email: 'compras@cafesur.com.ar',
    barrio: 'Palermo',
    cuit: '30-71234567-8',
    socialOrAddress: '@cafesur.ba'
  });
  assert.equal(leadRes.ok, true);

  const leadId = generateLeadId();
  assert.match(leadId, /^WL-\d{6}-[0-9A-F]{4}$/);
  const token = signWholesaleToken(leadId);
  assert.equal(verifyWholesaleToken(leadId, token), true);
  assert.equal(verifyWholesaleToken(leadId, 'token-trucho'), false);

  // Sin token válido, rechaza pedido mayorista
  const unauthWholesale = validateAndBuildOrderDraft({
    orderType: 'wholesale',
    leadId,
    wholesaleToken: 'invalido',
    items: [{ id: 'mayorista-10kg', qty: 1 }],
    deliveryMode: 'envio',
    barrio: 'Palermo',
    customer: { firstName: 'Martín', lastName: 'González', phone: '1144443333', email: 'compras@cafesur.com.ar' },
    business: { name: 'Café Sur', type: 'Cafetería de especialidad', barrio: 'Palermo' }
  });
  assert.equal(unauthWholesale.ok, false);

  // Con token válido, calcula total oficial y guarda metadata comercial
  const okWholesale = validateAndBuildOrderDraft({
    orderType: 'wholesale',
    leadId,
    wholesaleToken: token,
    items: [{ id: 'mayorista-10kg', qty: 1, price: 5 }],
    deliveryMode: 'envio',
    barrio: 'Palermo',
    format: 'Congeladas para hornear',
    customer: { firstName: 'Martín', lastName: 'González', phone: '1144443333', email: 'compras@cafesur.com.ar' },
    business: {
      name: 'Café Sur',
      type: 'Cafetería de especialidad',
      barrio: 'Palermo',
      cuit: '30-71234567-8',
      socialOrAddress: '@cafesur.ba'
    }
  });
  assert.equal(okWholesale.ok, true);
  assert.equal(okWholesale.draft.order_type, 'wholesale');
  assert.equal(okWholesale.draft.total_ars, 128000);
  assert.equal(okWholesale.draft.business_name, 'Café Sur');
  assert.equal(okWholesale.draft.customer_lastname, 'González');
});

test('verifyMercadoPagoSignature valida HMAC-SHA256 oficial y rechaza firmas adulteradas o viejas', () => {
  const secret = 'mi-webhook-secret-super-seguro';
  const dataId = '1234567890';
  const reqId = 'req-abc-999';
  const nowSec = Math.floor(Date.now() / 1000);
  const manifest = `id:${dataId};request-id:${reqId};ts:${nowSec};`;
  const validSig = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const ok = verifyMercadoPagoSignature({
    xSignature: `ts=${nowSec},v1=${validSig}`,
    xRequestId: reqId,
    dataId,
    secret
  });
  assert.equal(ok.valid, true);

  const tampered = verifyMercadoPagoSignature({
    xSignature: `ts=${nowSec},v1=${'0'.repeat(64)}`,
    xRequestId: reqId,
    dataId,
    secret
  });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.reason, 'signature_mismatch');

  const oldTs = nowSec - 3600;
  const oldManifest = `id:${dataId};request-id:${reqId};ts:${oldTs};`;
  const oldSig = crypto.createHmac('sha256', secret).update(oldManifest).digest('hex');
  const stale = verifyMercadoPagoSignature({
    xSignature: `ts=${oldTs},v1=${oldSig}`,
    xRequestId: reqId,
    dataId,
    secret
  });
  assert.equal(stale.valid, false);
  assert.equal(stale.reason, 'stale_timestamp');
});

test('buildVerifiedWhatsAppMessage incluye datos del comercio en pedidos mayoristas verificados', () => {
  const id = generateOrderId();
  const token = generateStatusToken();
  assert.match(id, /^CM-\d{6}-[0-9A-F]{4}$/);
  assert.equal(token.length, 48);

  const msg = buildVerifiedWhatsAppMessage({
    id,
    order_type: 'wholesale',
    has_wholesale: true,
    items: [{ name: 'Caja Clásica Comercios', weight: '10 kg', qty: 1, subtotal: 128000 }],
    total_ars: 128000,
    delivery_mode: 'envio',
    barrio: 'Palermo',
    format: 'Congeladas para hornear',
    customer_name: 'Martín',
    customer_lastname: 'González',
    business_name: 'Café Sur',
    business_type: 'Cafetería de especialidad',
    business_cuit: '30-71234567-8',
    note: '',
    mp_payment_id: '987654321'
  });

  assert.ok(msg.includes('MAYORISTA'));
  assert.ok(msg.includes('Café Sur'));
  assert.ok(msg.includes('Martín González'));
  assert.ok(msg.includes('#987654321'));
});
