/**
 * Chipá Magna · Fondo Animado del Hero ("Lluvia de Chipás")
 * Motor 2D liviano en Canvas con física suave, planos de profundidad,
 * reacción interactiva al cursor y soporte de prefers-reduced-motion.
 */
(function initFallingChipas() {
  const canvas = document.getElementById('chipaHeroCanvas');
  const hero = document.getElementById('inicio');
  if (!canvas || !hero) return;

  const ctx = canvas.getContext('2d');
  const burstBtn = document.getElementById('burstChipasBtn');
  const toggleBtn = document.getElementById('toggleRainBtn');
  const toggleLabel = document.getElementById('toggleRainLabel');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const spriteSources = [
    'images/chipa-sprite-1.png',
    'images/chipa-sprite-2.png'
  ];

  const sprites = [];
  let loadedCount = 0;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let chipas = [];
  let crumbs = [];
  let rafId = null;
  let isPaused = prefersReducedMotion;
  let isHeroVisible = true;
  let lastTime = 0;

  // Estado del puntero para repulsión juguetona
  const pointer = {
    x: -9999,
    y: -9999,
    active: false
  };

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(460, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    syncParticleCount();
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  /**
   * Crea una chipá con profundidad (0 = fondo suave, 1 = medio, 2 = primer plano).
   * Distribuye horizontalmente priorizando bordes y zonas abiertas para no tapar el texto.
   */
  function createChipa(startRandomY = false, burstMode = false) {
    const depthRoll = Math.random();
    const layer = depthRoll < 0.42 ? 0 : depthRoll < 0.80 ? 1 : 2;

    const baseSize = layer === 0
      ? randomBetween(34, 48)
      : layer === 1
        ? randomBetween(52, 74)
        : randomBetween(76, 98);

    const mobileScale = width < 768 ? 0.72 : 1;
    const size = baseSize * mobileScale;

    // En desktop, sesgar un poco hacia los laterales para enmarcar el contenido
    let x = Math.random() * width;
    if (!burstMode && width > 960 && layer === 2 && Math.random() < 0.65) {
      x = Math.random() < 0.5
        ? randomBetween(10, width * 0.22)
        : randomBetween(width * 0.76, width - 20);
    }

    const y = startRandomY
      ? randomBetween(-size, height + size)
      : burstMode
        ? randomBetween(-size * 2.5, -size * 0.4)
        : randomBetween(-height * 0.35, -size);

    const speedY = layer === 0
      ? randomBetween(24, 42)
      : layer === 1
        ? randomBetween(44, 68)
        : randomBetween(66, 96);

    return {
      x,
      y,
      vx: burstMode ? randomBetween(-38, 38) : randomBetween(-8, 8),
      vy: burstMode ? speedY * 1.45 : speedY,
      baseVy: speedY,
      size,
      layer,
      alpha: layer === 0 ? randomBetween(0.28, 0.42) : layer === 1 ? randomBetween(0.55, 0.76) : randomBetween(0.82, 0.96),
      angle: randomBetween(0, Math.PI * 2),
      spin: randomBetween(-0.7, 0.7) * (layer === 2 ? 1.15 : 0.85),
      swayAmp: randomBetween(10, 26),
      swaySpeed: randomBetween(0.6, 1.35),
      swayPhase: randomBetween(0, Math.PI * 2),
      spriteIndex: Math.floor(Math.random() * spriteSources.length),
      isBurst: burstMode
    };
  }

  function createCrumb(startRandomY = true) {
    return {
      x: Math.random() * width,
      y: startRandomY ? Math.random() * height : height + 10,
      r: randomBetween(1.6, 4.2),
      vy: randomBetween(-18, -36),
      vx: randomBetween(-8, 8),
      alpha: randomBetween(0.16, 0.42),
      color: Math.random() < 0.5 ? '#E5A029' : '#C8431B'
    };
  }

  function syncParticleCount() {
    const targetChipas = width < 640 ? 11 : width < 1024 ? 17 : 24;
    const targetCrumbs = width < 640 ? 14 : 26;

    if (chipas.length === 0) {
      for (let i = 0; i < targetChipas; i++) {
        chipas.push(createChipa(true, false));
      }
      // Ordenar por profundidad para render natural
      chipas.sort((a, b) => a.layer - b.layer);
    } else if (chipas.length < targetChipas) {
      while (chipas.length < targetChipas) {
        chipas.push(createChipa(true, false));
      }
      chipas.sort((a, b) => a.layer - b.layer);
    }

    if (crumbs.length === 0) {
      for (let i = 0; i < targetCrumbs; i++) {
        crumbs.push(createCrumb(true));
      }
    }
  }

  function spawnBurst(count = 10) {
    if (isPaused) {
      setPaused(false);
    }
    for (let i = 0; i < count; i++) {
      chipas.push(createChipa(false, true));
    }
    // Cap de rendimiento
    if (chipas.length > 52) {
      chipas.splice(0, chipas.length - 52);
    }
    chipas.sort((a, b) => a.layer - b.layer);
  }

  function setPaused(paused) {
    isPaused = paused;
    if (toggleBtn && toggleLabel) {
      toggleBtn.setAttribute('aria-pressed', String(paused));
      toggleLabel.textContent = paused ? 'Reanudar fondo' : 'Pausar fondo';
    }
    if (!paused && isHeroVisible && !rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function update(dt, nowSec) {
    // Actualizar partículas cálidas ascendentes (miguitas/calorcito)
    for (let i = 0; i < crumbs.length; i++) {
      const c = crumbs[i];
      c.y += c.vy * dt;
      c.x += (c.vx + Math.sin(nowSec + i) * 6) * dt;
      if (c.y < -12) {
        c.y = height + 10;
        c.x = Math.random() * width;
      }
    }

    // Actualizar chipás cayendo
    for (let i = chipas.length - 1; i >= 0; i--) {
      const p = chipas[i];

      // Retornar suavemente a su velocidad base
      p.vy += (p.baseVy - p.vy) * Math.min(1, dt * 1.8);
      p.vx *= Math.pow(0.92, dt * 60);

      // Interacción suave con cursor
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        const radius = 145;
        if (distSq < radius * radius && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / radius) * 260 * dt;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force * 0.65;
          p.spin += (dx > 0 ? 0.04 : -0.04);
        }
      }

      const sway = Math.cos(nowSec * p.swaySpeed + p.swayPhase) * p.swayAmp * dt;
      p.x += p.vx * dt + sway;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.spin *= Math.pow(0.992, dt * 60);

      // Wrap horizontal
      if (p.x < -p.size) p.x = width + p.size * 0.5;
      if (p.x > width + p.size) p.x = -p.size * 0.5;

      // Reciclar o limpiar chipás de ráfaga al caer debajo del viewport
      if (p.y > height + p.size * 1.2) {
        if (p.isBurst && chipas.length > 24) {
          chipas.splice(i, 1);
        } else {
          const fresh = createChipa(false, false);
          fresh.layer = p.layer;
          fresh.isBurst = false;
          chipas[i] = fresh;
        }
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // 1. Partículas doradas sutiles
    for (let i = 0; i < crumbs.length; i++) {
      const c = crumbs[i];
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Chipás cayendo
    for (let i = 0; i < chipas.length; i++) {
      const p = chipas[i];
      const img = sprites[p.spriteIndex];
      if (!img || !img.complete) continue;

      const aspect = img.naturalHeight / (img.naturalWidth || 1);
      const drawW = p.size;
      const drawH = p.size * aspect;

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      if (p.layer === 2) {
        ctx.shadowColor = 'rgba(90, 28, 10, 0.16)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 8;
      }

      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
  }

  function loop(timestamp) {
    if (isPaused || !isHeroVisible) {
      rafId = null;
      return;
    }

    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
    lastTime = timestamp;

    update(dt, timestamp / 1000);
    draw();

    rafId = requestAnimationFrame(loop);
  }

  // Eventos de mouse/touch sobre el hero
  hero.addEventListener('pointermove', (e) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  if (burstBtn) {
    burstBtn.addEventListener('click', () => {
      spawnBurst(12);
      burstBtn.classList.add('is-popping');
      setTimeout(() => burstBtn.classList.remove('is-popping'), 220);
    });
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      setPaused(!isPaused);
    });
  }

  // Pausar automáticamente cuando el hero sale de pantalla (0% gasto innecesario)
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      isHeroVisible = entries[0].isIntersecting;
      if (isHeroVisible && !isPaused && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    }, { threshold: 0.02 });
    observer.observe(hero);
  }

  window.addEventListener('resize', resize);

  // Precarga de sprites transparentes
  spriteSources.forEach((src, idx) => {
    const img = new Image();
    img.src = src;
    img.onload = () => {
      sprites[idx] = img;
      loadedCount++;
      if (loadedCount === spriteSources.length) {
        resize();
        draw(); // Dibuja 1 frame estático incluso si prefers-reduced-motion está activo
        setPaused(prefersReducedMotion);
        if (!prefersReducedMotion) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(loop);
        }
      }
    };
  });
})();
