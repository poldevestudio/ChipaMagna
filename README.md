# Chipá Magna · Artesanal 🧀🔥
### Sitio Web + Pasarela de Pagos Mercado Pago Checkout Pro (Vercel Serverless)

Sitio web comercial y arquitectura de cobro online para **Chipá Magna Artesanal** ([@chipamagna](https://www.instagram.com/chipamagna/)) en CABA.

---

## 💳 Arquitectura de Pasarela de Pagos (Filtro de Pedidos Reales)

Todos los pedidos (minoristas y mayorista +10 kg) pasan por **Mercado Pago Checkout Pro** antes de habilitar el contacto de coordinación por WhatsApp:

1. **Fuente única de verdad (`lib/catalog.js`):** todos los precios y totales se calculan únicamente en el servidor (`POST /api/create-order`). El navegador solo envía IDs y cantidades.
2. **Pago seguro delegado (`lib/mercadopago.js`):** el cliente paga dentro de Mercado Pago (tarjetas, débito, dinero en cuenta). El sitio nunca toca datos de tarjetas.
3. **Envío aparte:** el checkout cobra únicamente el valor de los productos; el envío en CABA se coordina y abona aparte al recibir (o sin cargo al retirar).
4. **Confirmación real servidor-a-servidor (`api/mp-webhook.js`):**
   - Valida la firma criptográfica `x-signature` (HMAC-SHA256) con `MP_WEBHOOK_SECRET`.
   - Consulta el pago directo a `GET /v1/payments/{id}` y verifica estado `approved`, moneda `ARS` y monto exacto contra la orden guardada.
   - Aplica idempotencia para evitar avisos duplicados.
   - Dispara automáticamente un **aviso de respaldo a la dueña** (`lib/notify.js` vía Email con Resend y/o Telegram Bot) con link directo `wa.me` al cliente.
5. **Confirmación post-pago (`gracias.html` + `api/order-status.js`):**
   - Cada orden tiene un `status_token` opaco anti-enumeración.
   - El botón **«Coordinar entrega por WhatsApp»** (con código `#CM-...` e ID de operación de Mercado Pago) se desbloquea **únicamente** cuando el servidor confirma `status === "paid"`.

---

## 📁 Estructura del Proyecto

```text
ChipaMagna/
├── index.html                 # Landing minorista + carrito CABA
├── mayorista.html             # Portal exclusivo comercios (+10 kg) con registro previo
├── nosotros.html              # Presentación de Chipá Magna (Belgrano) + historia de la chipá
├── gracias.html               # Página de verificación post-pago
├── css/styles.css             # Sistema visual + responsive PC/mobile
├── js/
│   ├── falling-chipas.js      # Canvas interactivo de chipás cayendo
│   ├── main.js                # UI minorista, carrito CABA y checkout
│   ├── mayorista.js           # Registro comercial, desbloqueo de lista y carrito mayorista
│   └── gracias.js             # Polling seguro a /api/order-status
├── api/                       # Vercel Serverless Functions (Node 20+ ESM, 0 deps)
│   ├── catalog.js             # GET  /api/catalog (solo minorista público)
│   ├── wholesale-access.js    # POST /api/wholesale-access (registra comercio y entrega lista +10 kg)
│   ├── create-order.js        # POST /api/create-order (minorista y mayorista)
│   ├── mp-webhook.js          # POST /api/mp-webhook
│   └── order-status.js        # GET  /api/order-status
├── lib/                       # Dominio y adaptadores desacoplados
│   ├── catalog.js             # Catálogos RETAIL_PACKS y WHOLESALE_PACKS (fuente única)
│   ├── security.js            # Validación, tokens HMAC (mayorista + orden) y firma webhooks MP
│   ├── mercadopago.js         # Cliente HTTP nativo para Checkout Pro & Payments API
│   ├── store.js               # Supabase REST (orders + wholesale_leads) / .data/ local
│   └── notify.js              # Respaldo automático a la dueña (Resend Email / Telegram)
├── supabase/schema.sql        # Tablas `wholesale_leads` y `orders` + índices + RLS
├── scripts/dev-server.mjs     # Servidor local Node puro (sin dependencias)
├── tests/payments.test.mjs    # Tests automatizados de seguridad minorista/mayorista
├── vercel.json                # Headers de seguridad HTTP y cache control
└── .env.example               # Plantilla de variables de entorno
```

---

## 🧪 Cómo correr y probar en local (sin credenciales de MP)

Requiere Node.js 20+ (no necesita `npm install`):

```bash
# 1. Correr tests automatizados de seguridad y precios
npm test

# 2. Levantar servidor local en modo simulación de pago
# (En PowerShell)
$env:ALLOW_LOCAL_PAYMENT_SIMULATION="true"; npm run dev
```

Abrí `http://localhost:3000/`, armá un pedido, tocá **«Pagar y confirmar pedido»** y en `gracias.html` usá el panel de prueba local para simular **pago aprobado / pendiente / rechazado** y comprobar cómo se desbloquea el botón de WhatsApp solo al aprobarse.

---

## 🚀 Checklist de Deploy a Producción (Vercel + Supabase + Mercado Pago)

1. **Base de datos (Supabase):** crear proyecto gratuito y ejecutar `supabase/schema.sql` en el SQL Editor.
2. **Variables de entorno en Vercel:** cargar las claves listadas en `.env.example`:
   - `APP_BASE_URL` (tu dominio HTTPS final, ej. `https://chipamagna.com.ar`)
   - `WHATSAPP_PHONE` (número real de la dueña, ej. `54911XXXXXXXX`)
   - `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` (desde *Mercado Pago Developers > Tus integraciones*)
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY` + `NOTIFY_EMAIL_TO` y/o `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`
   - Dejar `ALLOW_LOCAL_PAYMENT_SIMULATION=false` (en producción además el endpoint local ni siquiera existe en `/api/`).
3. **Configurar Webhook en Mercado Pago Developers:**
   - URL de producción: `https://tu-dominio/api/mp-webhook`
   - Evento: `Pagos (payment)`
   - Copiar la clave secreta generada en `MP_WEBHOOK_SECRET` en Vercel.
4. **Actualizar precios reales:** editar `lib/catalog.js` (y mantener en espejo el fallback de `js/main.js` si se abre sin servidor).
