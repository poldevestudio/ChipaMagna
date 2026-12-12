/**
 * ============================================================================
 * CHIPÁ MAGNA · FUENTE ÚNICA DE VERDAD DEL CATÁLOGO (Minorista & Mayorista)
 * ============================================================================
 * - RETAIL_PACKS: visibles en index.html y GET /api/catalog.
 * - WHOLESALE_PACKS: exclusivos para comercios (+10 kg), entregados ÚNICAMENTE
 *   vía POST /api/wholesale-access luego de registrar los datos del comercio.
 *
 * Todos los precios cobrados en Mercado Pago se calculan EXCLUSIVAMENTE aquí.
 */

export const DEFAULT_WHATSAPP_PHONE = '5491161376023';

export function getWhatsAppPhone() {
  return process.env.WHATSAPP_PHONE || DEFAULT_WHATSAPP_PHONE;
}

export const BRAND_INFO = {
  brandName: 'Chipá Magna Artesanal',
  instagramUrl: 'https://www.instagram.com/chipamagna/',
  currency: 'ARS',
  shippingPolicy: 'El envío en CABA se coordina y abona aparte al recibir (o sin cargo retirando por punto de entrega).',
  leadTimeNotice: 'Una vez acreditado el pago, coordinamos día y franja de entrega dentro de las 24–48 hs por WhatsApp.'
};

export const VALID_BARRIOS = [
  'Palermo',
  'Belgrano',
  'Colegiales',
  'Villa Crespo',
  'Chacarita',
  'Caballito',
  'Almagro',
  'Recoleta',
  'Núñez',
  'Villa Urquiza',
  'Villa Devoto',
  'Flores',
  'San Telmo / Centro',
  'Puerto Madero',
  'Otro barrio de CABA'
];

export const VALID_FORMATS = [
  'Congeladas para hornear',
  'Recién horneadas (a coordinar)'
];

export const VALID_BUSINESS_TYPES = [
  'Cafetería de especialidad',
  'Bar / Restó',
  'Panadería / Almacén gourmet',
  'Tienda de congelados / Dietética',
  'Oficina / Catering / Eventos',
  'Otro comercio'
];

export const RETAIL_PACKS = [
  {
    id: 'clasica-500',
    name: 'Pack Clásicas',
    weight: '500 g',
    weightKg: 0.5,
    yieldUnits: 17,
    yieldLabel: '~16 a 18 chipás',
    price: 8500,
    badge: null,
    isWholesale: false,
    description: 'Nuestra receta artesanal original de fécula de mandioca y blend de quesos reales. El infalible para los mates.'
  },
  {
    id: 'clasica-1kg',
    name: 'Pack Familiar',
    weight: '1 kg',
    weightKg: 1,
    yieldUnits: 34,
    yieldLabel: '~32 a 36 chipás',
    price: 15800,
    badge: 'Más pedido ★',
    isWholesale: false,
    description: 'Para tener siempre stock en el freezer y salvar meriendas, desayunos de domingo o visitas sorpresa.'
  },
  {
    id: 'doble-queso-500',
    name: 'Extra Queso / Intensas',
    weight: '500 g',
    weightKg: 0.5,
    yieldUnits: 16,
    yieldLabel: '~15 a 17 chipás',
    price: 9600,
    badge: 'Súper queseras',
    isWholesale: false,
    description: 'Un plus de queso estacionado que deja una costrita dorada bien crocante y corazón súper fundente.'
  },
  {
    id: 'saborizadas-500',
    name: 'Edición Saborizada',
    weight: '500 g',
    weightKg: 0.5,
    yieldUnits: 16,
    yieldLabel: '~15 a 17 chipás',
    price: 9200,
    badge: 'Consultar sabor',
    isWholesale: false,
    description: 'Tandas rotativas según la semana (orégano y ajo, cebollita caramelizada o pimienta negra). Preguntanos cuál salió hoy.'
  },
  {
    id: 'juntada-2kg',
    name: 'Combo Juntada / Freezer',
    weight: '2 kg',
    weightKg: 2,
    yieldUnits: 68,
    yieldLabel: '~64 a 70 chipás',
    price: 29800,
    badge: 'Mejor precio x kg',
    isWholesale: false,
    featuredFull: true,
    description: 'Cuatro bolsas de 500 g (podés combinar sabores). Ideal para reuniones en casa, cumpleaños o compartir entre amigos.'
  }
];

export const WHOLESALE_PACKS = [
  {
    id: 'mayorista-10kg',
    name: 'Caja Clásica Comercios',
    weight: '10 kg',
    weightKg: 10,
    yieldUnits: 340,
    yieldLabel: '~320 a 360 chipás',
    price: 128000,
    pricePerKgLabel: '$12.800 / kg',
    badge: 'Mínimo mayorista · 10 kg',
    isWholesale: true,
    description: 'Nuestra receta clásica en bolsas fraccionadas de 1 kg, listas para hornear a demanda en 15–20 min sin merma.'
  },
  {
    id: 'mayorista-20kg',
    name: 'Caja Barra Intensiva',
    weight: '20 kg',
    weightKg: 20,
    yieldUnits: 680,
    yieldLabel: '~640 a 720 chipás',
    price: 244000,
    pricePerKgLabel: '$12.200 / kg',
    badge: 'Más elegida por cafeterías ★',
    isWholesale: true,
    description: 'Mejor costo por kilo para locales con alta rotación semanal. Conserva calidad pareja en freezer hasta 90 días.'
  },
  {
    id: 'mayorista-extra-10kg',
    name: 'Caja Extra Queso Comercios',
    weight: '10 kg',
    weightKg: 10,
    yieldUnits: 320,
    yieldLabel: '~300 a 340 chipás',
    price: 142000,
    pricePerKgLabel: '$14.200 / kg',
    badge: 'Edición especial barra',
    isWholesale: true,
    description: 'Plus de queso estacionado para corteza bien dorada y perfil súper quesero. Ideal para cafeterías de especialidad.'
  }
];

export const CATALOG_PACKS = [...RETAIL_PACKS, ...WHOLESALE_PACKS];
export const RETAIL_PACKS_BY_ID = new Map(RETAIL_PACKS.map((p) => [p.id, p]));
export const WHOLESALE_PACKS_BY_ID = new Map(WHOLESALE_PACKS.map((p) => [p.id, p]));
export const PACKS_BY_ID = new Map(CATALOG_PACKS.map((p) => [p.id, p]));

export function formatARS(amount) {
  return '$' + Number(amount || 0).toLocaleString('es-AR');
}

/**
 * Construye el texto prearmado de WhatsApp SOLO para órdenes ya verificadas como pagas.
 */
export function buildVerifiedWhatsAppMessage(order) {
  const lines = order.items.map(
    (item) => `• ${item.qty} × ${item.name} (${item.weight}) — ${formatARS(item.subtotal)}`
  );

  const deliveryLine = order.delivery_mode === 'envio'
    ? `🛵 Entrega: Envío en CABA (${order.barrio || 'barrio a confirmar'}) · envío a coordinar/abonar al recibir`
    : '🛍️ Entrega: Retiro a coordinar en CABA';

  const fullName = [order.customer_name, order.customer_lastname].filter(Boolean).join(' ');
  const isWholesale = order.order_type === 'wholesale' || order.has_wholesale;

  return [
    isWholesale
      ? `¡Hola Chipá Magna! 🧀 Ya aboné mi pedido MAYORISTA #${order.id}:`
      : `¡Hola Chipá Magna! 🧀 Ya aboné mi pedido #${order.id}:`,
    '',
    ...lines,
    '',
    `👤 Contacto: ${fullName}`,
    order.business_name ? `🏪 Comercio: ${order.business_name}${order.business_type ? ` (${order.business_type})` : ''}` : null,
    order.business_cuit ? `🧾 CUIT/CUIL: ${order.business_cuit}` : null,
    `📦 Formato: ${order.format}`,
    deliveryLine,
    order.note ? `📝 Nota: ${order.note}` : null,
    `✅ Total abonado (productos): ${formatARS(order.total_ars)}`,
    order.mp_payment_id ? `💳 Operación Mercado Pago: #${order.mp_payment_id}` : null,
    '',
    '¿Coordinamos día y franja horaria de entrega? ¡Gracias!'
  ].filter((line) => line !== null).join('\n');
}
