/**
 * ============================================================================
 * CHIPÁ MAGNA · CONFIGURACIÓN CENTRALIZADA (Fácil de actualizar en 1 minuto)
 * ============================================================================
 * Reemplazá el número de WhatsApp y los valores de packs con la lista vigente
 * apenas la dueña confirme precios y barrio de retiro exacto.
 */
const CHIPAMAGNA_CONFIG = {
  brandName: 'Chipá Magna Artesanal',
  instagramUrl: 'https://www.instagram.com/chipamagna/',
  // Formato internacional sin "+" ni espacios (ej: 54911XXXXXXXX)
  whatsappPhone: '5491100000000',
  packs: [
    {
      id: 'clasica-500',
      name: 'Pack Clásicas',
      weight: '500 g',
      yieldUnits: 17,
      yieldLabel: '~16 a 18 chipás',
      price: 8500,
      badge: null,
      description: 'Nuestra receta artesanal original de fécula de mandioca y blend de quesos reales. El infalible para los mates.'
    },
    {
      id: 'clasica-1kg',
      name: 'Pack Familiar',
      weight: '1 kg',
      yieldUnits: 34,
      yieldLabel: '~32 a 36 chipás',
      price: 15800,
      badge: 'Más pedido ★',
      description: 'Para tener siempre stock en el freezer y salvar meriendas, desayunos de domingo o visitas sorpresa.'
    },
    {
      id: 'doble-queso-500',
      name: 'Extra Queso / Intensas',
      weight: '500 g',
      yieldUnits: 16,
      yieldLabel: '~15 a 17 chipás',
      price: 9600,
      badge: 'Súper queseras',
      description: 'Un plus de queso estacionado que deja una costrita dorada bien crocante y corazón súper fundente.'
    },
    {
      id: 'saborizadas-500',
      name: 'Edición Saborizada',
      weight: '500 g',
      yieldUnits: 16,
      yieldLabel: '~15 a 17 chipás',
      price: 9200,
      badge: 'Consultar sabor',
      description: 'Tandas rotativas según la semana (orégano y ajo, cebollita caramelizada o pimienta negra). Preguntanos cuál salió hoy.'
    },
    {
      id: 'juntada-2kg',
      name: 'Combo Juntada / Freezer',
      weight: '2 kg',
      yieldUnits: 68,
      yieldLabel: '~64 a 70 chipás',
      price: 29800,
      badge: 'Mejor precio x kg',
      description: 'Cuatro bolsas de 500 g (podés combinar sabores). Ideal para oficinas, cumpleaños o compartir entre amigos.'
    },
    {
      id: 'mayorista-10kg',
      name: 'Pack Mayorista Comercios',
      weight: '10 kg',
      yieldUnits: 340,
      yieldLabel: '~320 a 360 chipás',
      price: 128000,
      badge: 'Precio especial · +10 kg',
      isWholesale: true,
      description: 'Tarifa diferencial para cafeterías, bares y revendedores en CABA. Bolsas fraccionadas listas para hornear a demanda.'
    }
  ]
};

/* ==========================================================================
   Estado del Pedido y Helpers
   ========================================================================== */
const orderState = {
  quantities: {},
  deliveryMode: 'envio',
  barrio: '',
  format: 'Congeladas para hornear',
  note: ''
};

function formatARS(amount) {
  return '$' + Number(amount || 0).toLocaleString('es-AR');
}

function openWhatsApp(message) {
  const url = `https://wa.me/${CHIPAMAGNA_CONFIG.whatsappPhone}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* ==========================================================================
   Inicialización General
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initHeaderAndDrawer();
  initHeroFirstScrollSnap();
  renderPacks();
  initOrderBuilder();
  initIngredientsDropdown();
  initOvenTimer();
  initRitualModal();
  initFaqAccordion();
  initScrollReveal();

  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
});

/* ==========================================================================
   1. Header Scroll + Mobile Drawer
   ========================================================================== */
function initHeaderAndDrawer() {
  const header = document.getElementById('siteHeader');
  const navToggle = document.getElementById('navToggle');
  const drawer = document.getElementById('mobileDrawer');
  const drawerClose = document.getElementById('drawerClose');
  const floatingChipa = document.getElementById('floatingChipaCta');

  const onScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 18);
    if (floatingChipa) {
      const showFloating = y > 320;
      floatingChipa.classList.toggle('is-visible', showFloating);
      floatingChipa.setAttribute('aria-hidden', String(!showFloating));
      floatingChipa.tabIndex = showFloating ? 0 : -1;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function setDrawer(open) {
    if (!drawer || !navToggle) return;
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    navToggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (navToggle) navToggle.addEventListener('click', () => setDrawer(true));
  if (drawerClose) drawerClose.addEventListener('click', () => setDrawer(false));

  if (drawer) {
    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) setDrawer(false);
    });
    drawer.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setDrawer(false);
  });
}

/* ==========================================================================
   1.5 Primer Scroll suave del Hero hacia la tarjeta Mayorista (+10 kg)
   Solo actúa cuando la tarjeta queda debajo del primer pliegue (móvil/tablet)
   y se desliza con easing suave sin saltos bruscos.
   ========================================================================== */
function initHeroFirstScrollSnap() {
  const targetCard = document.getElementById('mayorista');
  const header = document.getElementById('siteHeader');
  if (!targetCard) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  let firstScrollConsumed = window.scrollY > 40;
  let animFrameId = null;
  let isAnimating = false;
  let touchStartY = null;

  function isOverlayOpen() {
    const drawer = document.getElementById('mobileDrawer');
    const modal = document.getElementById('ritualModal');
    return Boolean(
      (drawer && drawer.classList.contains('is-open')) ||
      (modal && modal.classList.contains('is-open'))
    );
  }

  function cancelSmoothGlide() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    isAnimating = false;
  }

  function smoothGlideToCard() {
    const headerHeight = header ? header.getBoundingClientRect().height : 72;
    const targetTop = Math.max(0, targetCard.getBoundingClientRect().top + window.scrollY - headerHeight - 14);
    const startY = window.scrollY;
    const distance = targetTop - startY;

    // Si la tarjeta ya está visible a la par (ej. en escritorio), no interceptar el scroll
    if (distance < 120) {
      firstScrollConsumed = true;
      return false;
    }

    firstScrollConsumed = true;
    isAnimating = true;

    const duration = 640;
    const startTime = performance.now();

    function step(now) {
      if (!isAnimating) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Curva suave cubic ease-out (arranca suave y frena justo en la tarjeta)
      const eased = 1 - Math.pow(1 - t, 3);
      window.scrollTo({ top: startY + distance * eased, behavior: 'instant' });

      if (t < 1) {
        animFrameId = requestAnimationFrame(step);
      } else {
        animFrameId = null;
        isAnimating = false;
      }
    }

    animFrameId = requestAnimationFrame(step);
    return true;
  }

  // Si el usuario ya bajó por otro medio (ej. click en botón/menú), no intervenir
  window.addEventListener('scroll', () => {
    if (!isAnimating && window.scrollY > 80) {
      firstScrollConsumed = true;
    }
  }, { passive: true });

  // Rueda / trackpad
  window.addEventListener('wheel', (e) => {
    if (isAnimating) {
      if (e.deltaY < -8) {
        cancelSmoothGlide();
      } else {
        e.preventDefault();
      }
      return;
    }
    if (firstScrollConsumed || isOverlayOpen()) return;
    if (window.scrollY <= 40 && e.deltaY > 10) {
      const started = smoothGlideToCard();
      if (started) e.preventDefault();
    }
  }, { passive: false });

  // Touch en celular/tablet
  window.addEventListener('touchstart', (e) => {
    if (isAnimating) {
      cancelSmoothGlide();
      return;
    }
    if (firstScrollConsumed || isOverlayOpen() || window.scrollY > 40) {
      touchStartY = null;
      return;
    }
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (touchStartY === null || firstScrollConsumed || isOverlayOpen()) return;
    const currentY = e.touches && e.touches[0] ? e.touches[0].clientY : touchStartY;
    const deltaY = touchStartY - currentY;
    if (deltaY > 28 && window.scrollY <= 40) {
      touchStartY = null;
      const started = smoothGlideToCard();
      if (started) e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('touchend', () => {
    touchStartY = null;
  }, { passive: true });
}

/* ==========================================================================
   2. Render de Packs & Armador de Pedido
   ========================================================================== */
function setPackQuantity(packId, nextQty) {
  const safeQty = Math.max(0, nextQty);
  if (safeQty === 0) {
    delete orderState.quantities[packId];
  } else {
    orderState.quantities[packId] = safeQty;
  }
  updatePackCardUI(packId, safeQty);
  updateOrderSummaryUI();
}

function renderPacks() {
  const grid = document.getElementById('packsGrid');
  if (!grid) return;

  grid.innerHTML = CHIPAMAGNA_CONFIG.packs.map((pack) => {
    const qty = orderState.quantities[pack.id] || 0;
    return `
      <article class="pack-card ${pack.isWholesale ? 'is-wholesale' : ''} ${qty > 0 ? 'has-qty' : ''}" data-pack-id="${pack.id}">
        ${pack.badge ? `<span class="pack-badge">${pack.badge}</span>` : ''}
        <div>
          <div class="pack-meta-row">
            <span class="pack-weight">${pack.weight}</span>
            <span class="pack-yield">${pack.yieldLabel}</span>
          </div>
          <h3>${pack.name}</h3>
          <p class="pack-desc">${pack.description}</p>
        </div>
        <div class="pack-footer">
          <span class="pack-price">${formatARS(pack.price)}</span>
          <div class="qty-stepper" aria-label="Cantidad de ${pack.name}">
            <button type="button" class="qty-btn" data-action="dec" data-id="${pack.id}" aria-label="Quitar uno" ${qty === 0 ? 'disabled' : ''}>−</button>
            <span class="qty-value" data-qty-for="${pack.id}">${qty}</span>
            <button type="button" class="qty-btn" data-action="inc" data-id="${pack.id}" aria-label="Sumar uno">+</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.qty-btn');
    if (!btn) return;
    const id = btn.dataset.id;
    const delta = btn.dataset.action === 'inc' ? 1 : -1;
    setPackQuantity(id, (orderState.quantities[id] || 0) + delta);
  });
}

function updatePackCardUI(packId, qty) {
  const card = document.querySelector(`.pack-card[data-pack-id="${packId}"]`);
  if (!card) return;
  card.classList.toggle('has-qty', qty > 0);
  const valEl = card.querySelector(`[data-qty-for="${packId}"]`);
  const decBtn = card.querySelector('[data-action="dec"]');
  if (valEl) valEl.textContent = qty;
  if (decBtn) decBtn.disabled = qty === 0;
}

function updateOrderSummaryUI() {
  const emptyEl = document.getElementById('orderEmptyState');
  const listEl = document.getElementById('orderItemsList');
  const totalPriceEl = document.getElementById('orderTotalPrice');
  const yieldTagEl = document.getElementById('orderYieldTag');
  const clearBtn = document.getElementById('clearOrderBtn');
  const headerCartCount = document.getElementById('headerCartCount');
  const floatingChipa = document.getElementById('floatingChipaCta');
  const floatingChipaCount = document.getElementById('floatingChipaCount');

  let totalPrice = 0;
  let totalUnits = 0;
  let totalPacks = 0;
  const rows = [];

  CHIPAMAGNA_CONFIG.packs.forEach((pack) => {
    const qty = orderState.quantities[pack.id] || 0;
    if (qty > 0) {
      const subtotal = qty * pack.price;
      totalPrice += subtotal;
      totalUnits += qty * pack.yieldUnits;
      totalPacks += qty;
      rows.push(`
        <li class="order-item-row">
          <div class="order-item-meta">
            <span class="order-item-name">${qty} × ${pack.name} (${pack.weight})</span>
            <span class="order-item-sub">~${qty * pack.yieldUnits} chipás aprox.${pack.isWholesale ? ' · Especial mayorista' : ''}</span>
          </div>
          <div class="order-item-actions">
            <span class="order-item-price">${formatARS(subtotal)}</span>
            <div class="mini-stepper" aria-label="Ajustar cantidad de ${pack.name}">
              <button type="button" class="mini-qty-btn" data-action="dec" data-id="${pack.id}" aria-label="Quitar uno">−</button>
              <button type="button" class="mini-qty-btn" data-action="inc" data-id="${pack.id}" aria-label="Sumar uno">+</button>
            </div>
          </div>
        </li>
      `);
    }
  });

  if (rows.length === 0) {
    if (emptyEl) emptyEl.hidden = false;
    if (listEl) {
      listEl.hidden = true;
      listEl.innerHTML = '';
    }
    if (clearBtn) clearBtn.hidden = true;
  } else {
    if (emptyEl) emptyEl.hidden = true;
    if (listEl) {
      listEl.hidden = false;
      listEl.innerHTML = rows.join('');
    }
    if (clearBtn) clearBtn.hidden = false;
  }

  if (totalPriceEl) totalPriceEl.textContent = formatARS(totalPrice);
  if (yieldTagEl) yieldTagEl.textContent = totalUnits > 0 ? `~${totalUnits} chipás aprox.` : '0 chipás aprox.';

  if (headerCartCount) {
    headerCartCount.hidden = totalPacks === 0;
    headerCartCount.textContent = totalPacks;
  }

  if (floatingChipaCount) {
    floatingChipaCount.hidden = totalPacks === 0;
    floatingChipaCount.textContent = totalPacks;
  }
  if (floatingChipa) {
    floatingChipa.setAttribute('href', totalPacks > 0 ? '#orderBuilder' : '#packs');
  }
}

function initOrderBuilder() {
  const deliveryBtns = document.querySelectorAll('[data-delivery]');
  const formatBtns = document.querySelectorAll('[data-format]');
  const barrioField = document.getElementById('barrioField');
  const barrioSelect = document.getElementById('barrioSelect');
  const orderNote = document.getElementById('orderNote');
  const sendBtn = document.getElementById('sendWhatsappBtn');
  const clearBtn = document.getElementById('clearOrderBtn');
  const wholesaleBtn = document.getElementById('wholesaleBtn');
  const orderItemsList = document.getElementById('orderItemsList');
  const orderBuilder = document.getElementById('orderBuilder');

  if (orderItemsList) {
    orderItemsList.addEventListener('click', (e) => {
      const btn = e.target.closest('.mini-qty-btn');
      if (!btn) return;
      const id = btn.dataset.id;
      const delta = btn.dataset.action === 'inc' ? 1 : -1;
      setPackQuantity(id, (orderState.quantities[id] || 0) + delta);
    });
  }

  deliveryBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      deliveryBtns.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-checked', 'true');
      orderState.deliveryMode = btn.dataset.delivery;
      if (barrioField) {
        barrioField.style.display = orderState.deliveryMode === 'envio' ? '' : 'none';
      }
    });
  });

  formatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      formatBtns.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-checked', 'true');
      orderState.format = btn.dataset.format;
    });
  });

  if (barrioSelect) {
    barrioSelect.addEventListener('change', () => {
      orderState.barrio = barrioSelect.value;
    });
  }

  if (orderNote) {
    orderNote.addEventListener('input', () => {
      orderState.note = orderNote.value.trim();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      Object.keys(orderState.quantities).forEach((id) => {
        delete orderState.quantities[id];
        updatePackCardUI(id, 0);
      });
      updateOrderSummaryUI();
    });
  }

  if (wholesaleBtn) {
    wholesaleBtn.addEventListener('click', () => {
      const wholesaleId = 'mayorista-10kg';
      const currentQty = orderState.quantities[wholesaleId] || 0;
      if (currentQty === 0) {
        setPackQuantity(wholesaleId, 1);
      }
      if (orderBuilder) {
        orderBuilder.scrollIntoView({ behavior: 'smooth', block: 'center' });
        orderBuilder.classList.remove('is-highlighted');
        void orderBuilder.offsetWidth;
        orderBuilder.classList.add('is-highlighted');
        window.setTimeout(() => orderBuilder.classList.remove('is-highlighted'), 1400);
      }
    });
  }

  if (sendBtn) {
    sendBtn.addEventListener('click', () => {
      const selectedPacks = CHIPAMAGNA_CONFIG.packs.filter((p) => (orderState.quantities[p.id] || 0) > 0);
      let message = '';

      if (selectedPacks.length === 0) {
        message = '¡Hola Chipá Magna! 🧀 Estaba viendo la web y quiero hacer un pedido de chipás artesanales en CABA. ¿Qué variedades y días de entrega tienen disponibles?';
      } else {
        let total = 0;
        const hasWholesale = selectedPacks.some((p) => p.isWholesale);
        const lines = selectedPacks.map((p) => {
          const qty = orderState.quantities[p.id];
          total += qty * p.price;
          return `• ${qty} × ${p.name} (${p.weight}) — ${formatARS(qty * p.price)}`;
        });

        const deliveryLine = orderState.deliveryMode === 'envio'
          ? `🛵 Entrega: Envío en CABA${orderState.barrio ? ` (${orderState.barrio})` : ' (barrio a confirmar)'}`
          : '🛍️ Entrega: Retiro a coordinar en CABA';

        message = [
          hasWholesale
            ? '¡Hola Chipá Magna! 🧀 Quiero hacer un pedido MAYORISTA (precio especial desde 10 kg) desde la web:'
            : '¡Hola Chipá Magna! 🧀 Quiero armar este pedido desde la web:',
          '',
          ...lines,
          '',
          `📦 Formato: ${orderState.format}`,
          deliveryLine,
          orderState.note ? `📝 Nota: ${orderState.note}` : null,
          `💰 Total estimado: ${formatARS(total)}`,
          '',
          '¿Me confirmás disponibilidad y cuándo coordinamos? ¡Gracias!'
        ].filter((line) => line !== null).join('\n');
      }

      openWhatsApp(message);
    });
  }
}

/* ==========================================================================
   3. Desplegable de Ingredientes con Chipacito
   ========================================================================== */
function initIngredientsDropdown() {
  const dropdown = document.getElementById('ingredientsDropdown');
  const toggle = document.getElementById('ingredientsToggle');
  const panel = document.getElementById('ingredientsPanel');
  if (!dropdown || !toggle || !panel) return;

  toggle.addEventListener('click', () => {
    const isOpen = dropdown.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    panel.setAttribute('aria-hidden', String(!isOpen));
    panel.style.maxHeight = isOpen ? `${panel.scrollHeight}px` : null;
  });

  window.addEventListener('resize', () => {
    if (dropdown.classList.contains('is-open')) {
      panel.style.maxHeight = `${panel.scrollHeight}px`;
    }
  });
}

/* ==========================================================================
   4. Timer Interactivo del "Ritual para despertar la chipá"
   ========================================================================== */
function initOvenTimer() {
  const clockEl = document.getElementById('timerClock');
  const statusEl = document.getElementById('timerStatus');
  const fillEl = document.getElementById('timerProgressFill');
  const startBtn = document.getElementById('timerStartBtn');
  const resetBtn = document.getElementById('timerResetBtn');
  const presetBtns = document.querySelectorAll('.preset-btn');

  if (!clockEl || !startBtn || !resetBtn) return;

  let totalSeconds = 18 * 60;
  let remainingSeconds = totalSeconds;
  let intervalId = null;

  function formatClock(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.6);
      });
    } catch (_) {
      // Silencio seguro si el navegador bloquea audio
    }
  }

  function renderTimer() {
    clockEl.textContent = formatClock(remainingSeconds);
    const pct = totalSeconds > 0 ? ((totalSeconds - remainingSeconds) / totalSeconds) * 100 : 0;
    if (fillEl) fillEl.style.width = `${pct}%`;

    if (remainingSeconds === 0) {
      statusEl.textContent = '¡Listas! Sacalas del horno — Advertencia: generan felicidad inmediata ♡';
    } else if (intervalId) {
      const ratio = pct / 100;
      if (ratio < 0.35) {
        statusEl.textContent = 'Golpe de calor fuerte: están empezando a despegar y expandirse…';
      } else if (ratio < 0.72) {
        statusEl.textContent = 'Dejalas hacer lo suyo: ahora inflan y se llena la casa de olor a queso.';
      } else {
        statusEl.textContent = '¡Recta final! Chusmeá por el vidrio hasta verlas bien doraditas.';
      }
    }
  }

  function stopTimer() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    startBtn.textContent = remainingSeconds < totalSeconds && remainingSeconds > 0 ? 'Seguir timer' : 'Iniciar timer';
  }

  startBtn.addEventListener('click', () => {
    if (intervalId) {
      stopTimer();
      statusEl.textContent = 'Timer en pausa. Cuando quieras seguimos.';
      return;
    }
    if (remainingSeconds === 0) {
      remainingSeconds = totalSeconds;
    }
    startBtn.textContent = 'Pausar';
    renderTimer();
    intervalId = setInterval(() => {
      remainingSeconds = Math.max(0, remainingSeconds - 1);
      renderTimer();
      if (remainingSeconds === 0) {
        stopTimer();
        playGentleChime();
      }
    }, 1000);
  });

  resetBtn.addEventListener('click', () => {
    stopTimer();
    remainingSeconds = totalSeconds;
    statusEl.textContent = 'Horno precalentado a 200–220 °C y placa lista. ¡Dale play cuando entren!';
    renderTimer();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      stopTimer();
      totalSeconds = Number(btn.dataset.minutes) * 60;
      remainingSeconds = totalSeconds;
      statusEl.textContent = `Timer listo para ${btn.dataset.minutes} minutos. ¡Cuando entren al horno dale play!`;
      renderTimer();
    });
  });

  renderTimer();
}

/* ==========================================================================
   5. Modal del Sello Original del Ritual
   ========================================================================== */
function initRitualModal() {
  const modal = document.getElementById('ritualModal');
  const openBtn = document.getElementById('openRitualModalBtn');
  const closeBtn = document.getElementById('closeRitualModalBtn');
  if (!modal || !openBtn) return;

  const setOpen = (open) => {
    modal.classList.toggle('is-open', open);
    modal.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };

  openBtn.addEventListener('click', () => setOpen(true));
  if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) setOpen(false);
  });
}

/* ==========================================================================
   6. Acordeón de Preguntas Frecuentes
   ========================================================================== */
function initFaqAccordion() {
  const list = document.getElementById('faqList');
  if (!list) return;

  // Abrir el primer ítem por defecto usando su scrollHeight real
  const firstItem = list.querySelector('.faq-item');
  if (firstItem) {
    firstItem.classList.add('is-open');
    const firstPanel = firstItem.querySelector('.faq-panel');
    if (firstPanel) firstPanel.style.maxHeight = `${firstPanel.scrollHeight}px`;
  }

  window.addEventListener('resize', () => {
    const openPanel = list.querySelector('.faq-item.is-open .faq-panel');
    if (openPanel) openPanel.style.maxHeight = `${openPanel.scrollHeight}px`;
  });

  list.addEventListener('click', (e) => {
    const trigger = e.target.closest('.faq-trigger');
    if (!trigger) return;
    const item = trigger.closest('.faq-item');
    const panel = item.querySelector('.faq-panel');
    const isOpen = item.classList.contains('is-open');

    list.querySelectorAll('.faq-item').forEach((other) => {
      other.classList.remove('is-open');
      other.querySelector('.faq-trigger').setAttribute('aria-expanded', 'false');
      other.querySelector('.faq-panel').style.maxHeight = null;
    });

    if (!isOpen) {
      item.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      panel.style.maxHeight = panel.scrollHeight + 'px';
    }
  });
}

/* ==========================================================================
   7. Scroll Reveal Suave
   ========================================================================== */
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: '0px 0px 120px 0px' });

  els.forEach((el) => io.observe(el));
}
