/**
 * ============================================================================
 * CHIPÁ MAGNA · SERVIDOR DE DESARROLLO LOCAL (Sin dependencias externas)
 * ============================================================================
 * Levanta el sitio estático + los mismos handlers serverless de /api/*.js
 * que corre Vercel en producción.
 *
 * Uso:
 *   npm run dev
 *   (opcional: ALLOW_LOCAL_PAYMENT_SIMULATION=true para probar pagos sin token MP)
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import catalogHandler from '../api/catalog.js';
import createOrderHandler from '../api/create-order.js';
import mpWebhookHandler from '../api/mp-webhook.js';
import orderStatusHandler from '../api/order-status.js';
import wholesaleAccessHandler from '../api/wholesale-access.js';
import { readJsonBody, safeEqual, sendJson } from '../lib/security.js';
import { getOrderById, updateOrder } from '../lib/store.js';
import { notifyOwnerOrderPaid } from '../lib/notify.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

async function loadEnvFile(filename) {
  try {
    const content = await fs.readFile(path.join(ROOT_DIR, filename), 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // Archivo .env opcional
  }
}

await loadEnvFile('.env.local');
await loadEnvFile('.env');

const PORT = Number(process.env.PORT || 3000);
const API_ROUTES = {
  '/api/catalog': catalogHandler,
  '/api/create-order': createOrderHandler,
  '/api/mp-webhook': mpWebhookHandler,
  '/api/order-status': orderStatusHandler,
  '/api/wholesale-access': wholesaleAccessHandler
};

/**
 * Simulador SOLO de desarrollo local (jamás desplegado en Vercel /api).
 * Permite probar los 3 estados de gracias.html sin credenciales reales de MP.
 */
async function handleLocalSimulation(req, res) {
  if (process.env.ALLOW_LOCAL_PAYMENT_SIMULATION !== 'true') {
    return sendJson(res, 403, { error: 'Simulación local deshabilitada.' });
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'JSON inválido.' });
  }

  const { orderId, token, outcome } = body || {};
  const allowedOutcomes = ['paid', 'pending_payment', 'rejected'];
  if (!orderId || !token || !allowedOutcomes.includes(outcome)) {
    return sendJson(res, 400, { error: 'Parámetros de simulación inválidos.' });
  }

  const order = await getOrderById(orderId);
  if (!order || !safeEqual(order.status_token, token)) {
    return sendJson(res, 404, { error: 'Orden no encontrada.' });
  }

  const patch = {
    status: outcome,
    mp_payment_id: outcome === 'paid' ? `SIM-${Date.now().toString().slice(-6)}` : order.mp_payment_id,
    mp_payment_status: outcome === 'paid' ? 'approved' : outcome
  };
  if (outcome === 'paid' && !order.paid_at) {
    patch.paid_at = new Date().toISOString();
  }

  const updated = await updateOrder(order.id, patch);

  if (outcome === 'paid' && updated && !order.owner_notified_at) {
    await notifyOwnerOrderPaid(updated);
    await updateOrder(order.id, { owner_notified_at: new Date().toISOString() });
  }

  return sendJson(res, 200, { ok: true, orderId: order.id, status: outcome });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  // Poblar req.query igual que Vercel Serverless
  req.query = Object.fromEntries(url.searchParams.entries());

  if (pathname === '/__local/simulate-payment') {
    return handleLocalSimulation(req, res);
  }

  if (API_ROUTES[pathname]) {
    try {
      return await API_ROUTES[pathname](req, res);
    } catch (err) {
      console.error('[dev-server] Unhandled API error:', err);
      return sendJson(res, 500, { error: 'Error interno del servidor.' });
    }
  }

  // Servir archivos estáticos del proyecto (bloqueando carpetas privadas)
  const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (
    cleanRel.includes('..') ||
    cleanRel.startsWith('api/') ||
    cleanRel.startsWith('lib/') ||
    cleanRel.startsWith('scripts/') ||
    cleanRel.startsWith('supabase/') ||
    cleanRel.startsWith('tests/') ||
    cleanRel.startsWith('.data/') ||
    cleanRel.startsWith('.env') ||
    cleanRel === 'package.json' ||
    cleanRel === 'vercel.json' ||
    cleanRel === 'README.md'
  ) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const filePath = path.join(ROOT_DIR, cleanRel);
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const content = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, () => {
  const mode = process.env.MP_ACCESS_TOKEN
    ? 'Mercado Pago'
    : process.env.ALLOW_LOCAL_PAYMENT_SIMULATION === 'true'
      ? 'Simulación local (sin token MP)'
      : 'Sin credenciales MP (configurá .env.local)';
  console.log(`\n🧀 Chipá Magna dev server activo en http://localhost:${PORT}`);
  console.log(`   Modo pasarela: ${mode}\n`);
});
