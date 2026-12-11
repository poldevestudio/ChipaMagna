/**
 * ============================================================================
 * CHIPÁ MAGNA · VERIFICACIÓN POST-CHECKOUT (gracias.html)
 * ============================================================================
 * Nunca confía en parámetros de URL para desbloquear WhatsApp.
 * Consulta exclusivamente GET /api/order-status?id=...&token=... en el servidor
 * y habilita el botón de WhatsApp SOLO cuando el webhook confirmó `paid`.
 */
(function initGraciasPage() {
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('order') || '';
  const token = params.get('token') || '';
  const hint = params.get('hint') || '';
  const isSimRequested = params.get('sim') === '1';

  const iconWrap = document.getElementById('statusIconWrap');
  const kickerEl = document.getElementById('statusKicker');
  const titleEl = document.getElementById('statusTitle');
  const msgEl = document.getElementById('statusMessage');
  const receiptBox = document.getElementById('receiptBox');
  const receiptOrderId = document.getElementById('receiptOrderId');
  const receiptStatusPill = document.getElementById('receiptStatusPill');
  const receiptItems = document.getElementById('receiptItems');
  const receiptMeta = document.getElementById('receiptMeta');
  const receiptTotal = document.getElementById('receiptTotal');
  const waBtn = document.getElementById('verifiedWhatsappBtn');
  const recheckBtn = document.getElementById('recheckBtn');
  const backToShopBtn = document.getElementById('backToShopBtn');
  const backupNote = document.getElementById('backupNote');
  const simBanner = document.getElementById('simBanner');

  let pollAttempts = 0;
  let pollTimerId = null;
  const MAX_AUTO_POLLS = 14;

  function formatARS(amount) {
    return '$' + Number(amount || 0).toLocaleString('es-AR');
  }

  function setStatusIcon(state) {
    iconWrap.className = `status-icon-wrap is-${state}`;
    if (state === 'loading') {
      iconWrap.innerHTML = '<span class="status-spinner"></span>';
    } else if (state === 'paid') {
      iconWrap.innerHTML = '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
    } else if (state === 'pending') {
      iconWrap.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
    } else {
      iconWrap.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    }
  }

  function renderReceipt(order) {
    receiptBox.hidden = false;
    receiptOrderId.textContent = `#${order.id}`;
    receiptTotal.textContent = formatARS(order.totalArs);

    const statusLabels = {
      paid: { text: 'Pago verificado ✓', cls: 'is-paid' },
      pending: { text: 'Esperando pago', cls: 'is-pending' },
      pending_payment: { text: 'Acreditación en proceso', cls: 'is-pending' },
      rejected: { text: 'No completado', cls: 'is-rejected' }
    };
    const badge = statusLabels[order.status] || statusLabels.pending;
    receiptStatusPill.textContent = badge.text;
    receiptStatusPill.className = `receipt-pill ${badge.cls}`;

    receiptItems.innerHTML = (order.items || []).map((item) => `
      <li>
        <span><strong>${Number(item.qty)} × ${escapeHtml(item.name)}</strong> (${escapeHtml(item.weight)})</span>
        <strong>${formatARS(item.subtotal)}</strong>
      </li>
    `).join('');

    const deliverySummary = order.deliveryMode === 'envio'
      ? `Envío en CABA (${order.barrio || 'a coordinar'})`
      : 'Retiro a coordinar en CABA';

    const metaRows = [
      `<span><strong>Contacto:</strong> ${escapeHtml(order.customerName)}</span>`,
      order.businessName
        ? `<span><strong>Comercio:</strong> ${escapeHtml(order.businessName)}${order.businessType ? ` (${escapeHtml(order.businessType)})` : ''}</span>`
        : null,
      `<span><strong>Formato:</strong> ${escapeHtml(order.format)}</span>`,
      `<span><strong>Entrega:</strong> ${escapeHtml(deliverySummary)}</span>`
    ].filter(Boolean);
    if (order.mpPaymentId) {
      metaRows.push(`<span><strong>Operación Mercado Pago:</strong> #${escapeHtml(order.mpPaymentId)}</span>`);
    }
    if (order.note) {
      metaRows.push(`<span><strong>Nota:</strong> ${escapeHtml(order.note)}</span>`);
    }
    receiptMeta.innerHTML = metaRows.join('');

    if (backToShopBtn) {
      backToShopBtn.href = order.orderType === 'wholesale' ? 'mayorista.html' : 'index.html#packs';
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text || '');
    return div.innerHTML;
  }

  function renderOrderState(order) {
    renderReceipt(order);

    waBtn.hidden = true;
    recheckBtn.hidden = true;
    backToShopBtn.hidden = true;
    backupNote.hidden = true;

    if (order.status === 'paid') {
      stopPolling();
      setStatusIcon('paid');
      kickerEl.textContent = 'Pago acreditado con éxito';
      titleEl.textContent = '¡Gracias por tu pedido! Ya podés coordinar la entrega';
      msgEl.textContent = 'Confirmamos tu pago en Mercado Pago. Tocá el botón de abajo para mandarnos tu código verificado por WhatsApp y elegir día y franja horaria (dentro de las 24–48 hs).';
      if (order.whatsappUrl) {
        waBtn.href = order.whatsappUrl;
        waBtn.hidden = false;
      }
      backupNote.hidden = false;
      return;
    }

    if (order.status === 'rejected') {
      stopPolling();
      setStatusIcon('rejected');
      kickerEl.textContent = 'Pago no completado';
      titleEl.textContent = 'No pudimos acreditar tu pago';
      msgEl.textContent = 'El intento en Mercado Pago fue rechazado o cancelado, así que no se generó ningún cargo. Podés volver a la tienda e intentar nuevamente.';
      backToShopBtn.hidden = false;
      return;
    }

    // Estado pending o pending_payment
    setStatusIcon(pollAttempts < MAX_AUTO_POLLS && !isSimRequested ? 'loading' : 'pending');
    kickerEl.textContent = order.status === 'pending_payment' ? 'Pago en proceso' : 'Aguardando confirmación';
    titleEl.textContent = hint === 'failure'
      ? 'El pago quedó sin finalizar'
      : 'Todavía estamos esperando la confirmación de Mercado Pago';
    msgEl.textContent = order.status === 'pending_payment'
      ? 'Tu pago está siendo procesado por Mercado Pago. Apenas se acredite, se desbloquea el botón de WhatsApp automáticamente y también te avisamos nosotros.'
      : 'Apenas Mercado Pago nos confirme el pago aprobado, se habilita el botón de WhatsApp con tu código de pedido.';

    recheckBtn.hidden = false;
    backToShopBtn.hidden = false;
  }

  function renderError(text) {
    stopPolling();
    setStatusIcon('rejected');
    kickerEl.textContent = 'Enlace inválido';
    titleEl.textContent = 'No encontramos ese pedido';
    msgEl.textContent = text;
    backToShopBtn.hidden = false;
  }

  function stopPolling() {
    if (pollTimerId) {
      clearTimeout(pollTimerId);
      pollTimerId = null;
    }
  }

  async function checkOrderStatus(scheduleNext = true) {
    if (!orderId || !token) {
      renderError('Falta el código de verificación del pedido. Volvé a la tienda para armar un pedido nuevo.');
      return;
    }

    try {
      const res = await fetch(
        `/api/order-status?id=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        renderError(data.error || 'No pudimos validar este pedido.');
        return;
      }

      renderOrderState(data);

      if (scheduleNext && data.status !== 'paid' && data.status !== 'rejected' && !isSimRequested) {
        pollAttempts++;
        if (pollAttempts < MAX_AUTO_POLLS) {
          const delay = Math.min(5000, 1800 + pollAttempts * 450);
          pollTimerId = setTimeout(() => checkOrderStatus(true), delay);
        } else {
          setStatusIcon('pending');
        }
      }
    } catch {
      renderError('No pudimos conectarnos con el servidor para verificar tu pago. Probá recargar en unos segundos.');
      recheckBtn.hidden = false;
    }
  }

  async function initLocalSimBannerIfAllowed() {
    if (!isSimRequested || !simBanner) return;
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = await res.json();
      if (data.paymentMode === 'local_simulation') {
        simBanner.hidden = false;
        simBanner.addEventListener('click', async (e) => {
          const btn = e.target.closest('[data-sim]');
          if (!btn) return;
          btn.disabled = true;
          try {
            await fetch('/__local/simulate-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId, token, outcome: btn.dataset.sim })
            });
            await checkOrderStatus(false);
          } finally {
            btn.disabled = false;
          }
        });
      }
    } catch {
      // Silencio seguro fuera de dev local
    }
  }

  if (recheckBtn) {
    recheckBtn.addEventListener('click', () => {
      pollAttempts = 0;
      setStatusIcon('loading');
      checkOrderStatus(true);
    });
  }

  initLocalSimBannerIfAllowed();
  checkOrderStatus(true);
})();
