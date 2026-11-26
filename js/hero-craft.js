/**
 * hero-craft.js
 * Minimal & Aesthetic Hero:
 * - Interactive MacPaint CRT Drawing Canvas (vintage 1-bit pixel doodle pad)
 * - Kinetic Typography Spring Physics for "Max"
 * - 3D Tilt Perspective for the Clear Macintosh
 * - Smooth Scroll Handover into the WebGL #work gallery
 */
(() => {
  // 1. Interactive MacPaint Canvas (Vintage 1-bit Pixel Doodle Pad)
  function initMacDoodleCanvas() {
    const canvas = document.querySelector('[data-doodle-canvas]');
    const hint = document.querySelector('[data-doodle-hint]');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    // Background phosphor off-white
    ctx.fillStyle = '#DFE2DF';
    ctx.fillRect(0, 0, W, H);

    // Initial retro 1-bit pixel art greeting ("HELLO WORLD" + pixel heart)
    function drawInitialArt() {
      ctx.fillStyle = '#111111';
      ctx.font = '16px monospace';
      ctx.fillText('HELLO WORLD', 110, 80);

      // Draw a retro pixel heart at center
      const heart = [
        [0, 1, 1, 0, 0, 1, 1, 0],
        [1, 1, 1, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
      ];
      const pxSize = 4;
      const startX = Math.round(W / 2 - (heart[0].length * pxSize) / 2);
      const startY = 105;

      for (let r = 0; r < heart.length; r++) {
        for (let c = 0; c < heart[r].length; c++) {
          if (heart[r][c]) {
            ctx.fillRect(startX + c * pxSize, startY + r * pxSize, pxSize, pxSize);
          }
        }
      }
    }

    drawInitialArt();

    // Drawing interaction (click & drag)
    let isDrawing = false;
    let hasDoodled = false;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      return {
        x: Math.round((e.clientX - rect.left) * scaleX),
        y: Math.round((e.clientY - rect.top) * scaleY)
      };
    }

    function drawPixel(pos) {
      ctx.fillStyle = '#111111';
      // 2x2 retro pixel block
      ctx.fillRect(pos.x - 1, pos.y - 1, 2, 2);
      if (!hasDoodled && hint) {
        hint.style.opacity = '0';
        hasDoodled = true;
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      canvas.setPointerCapture(e.pointerId);
      drawPixel(getPos(e));
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      drawPixel(getPos(e));
    });

    function stopDrawing(e) {
      if (isDrawing) {
        isDrawing = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    }

    canvas.addEventListener('pointerup', stopDrawing);
    canvas.addEventListener('pointercancel', stopDrawing);
  }

  // 2. Interactive Kinetic Typography for "Max"
  function initKineticTypography() {
    const chars = document.querySelectorAll('[data-char]');
    const hero = document.querySelector('[data-hero]');
    if (!chars.length || !hero) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const charStates = Array.from(chars).map((el) => ({
      el,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      rot: 0,
      vRot: 0,
      targetRot: 0
    }));

    let isTracking = false;
    let animId = null;

    hero.addEventListener('pointerenter', () => { isTracking = true; });
    hero.addEventListener('pointerleave', () => {
      isTracking = false;
      charStates.forEach(s => { s.targetX = 0; s.targetY = 0; s.targetRot = 0; });
    });

    hero.addEventListener('pointermove', (e) => {
      charStates.forEach((state) => {
        const rect = state.el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;
        const dist = Math.hypot(dx, dy);
        const radius = 200;

        if (dist < radius && isTracking) {
          const power = Math.pow(1 - dist / radius, 1.8);
          state.targetX = (dx / dist) * power * 20;
          state.targetY = (dy / dist) * power * 15;
          state.targetRot = (dx / radius) * power * 12;
        } else {
          state.targetX = 0;
          state.targetY = 0;
          state.targetRot = 0;
        }
      });

      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(updatePhysics);
      }
    });

    const k = 140;
    const c = 16;
    let lastTime = performance.now();

    function updatePhysics(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;
      let hasMotion = false;

      charStates.forEach((s) => {
        const fx = -k * (s.x - s.targetX) - c * s.vx;
        s.vx += fx * dt;
        s.x += s.vx * dt;

        const fy = -k * (s.y - s.targetY) - c * s.vy;
        s.vy += fy * dt;
        s.y += s.vy * dt;

        const fRot = -k * (s.rot - s.targetRot) - c * s.vRot;
        s.vRot += fRot * dt;
        s.rot += s.vRot * dt;

        if (Math.abs(s.vx) > 0.01 || Math.abs(s.x - s.targetX) > 0.01) hasMotion = true;
        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) rotate(${s.rot.toFixed(2)}deg)`;
      });

      if (hasMotion || isTracking) {
        animId = requestAnimationFrame(updatePhysics);
      } else {
        animId = null;
      }
    }
  }

  // 3. 3D Tilt Perspective for the Clear Macintosh Rig
  function initMacTilt() {
    const stage = document.querySelector('[data-mac-stage]');
    const rig = document.querySelector('[data-mac-rig]');
    if (!stage || !rig) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    stage.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 to 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5;

      const rotY = x * 10; // max 5 deg tilt
      const rotX = -y * 8;
      rig.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
    });

    stage.addEventListener('pointerleave', () => {
      rig.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });
  }

  // 4. Smooth Scroll Handover into #work
  function initScrollHandover() {
    const hero = document.querySelector('[data-hero]');
    const canvas = document.querySelector('.hero__canvas');
    const workSection = document.querySelector('[data-work]');
    const cue = document.querySelector('[data-scroll-cue]');

    if (!hero || !canvas || !workSection) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (cue) {
      cue.addEventListener('click', (e) => {
        e.preventDefault();
        const targetTop = workSection.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: targetTop,
          behavior: reduceMotion ? 'auto' : 'smooth'
        });
      });
    }

    if (reduceMotion) return;

    let ticking = false;

    function onScroll() {
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight || window.innerHeight;

      if (scrollY <= heroHeight + 50) {
        const p = Math.min(1, Math.max(0, scrollY / heroHeight));
        const scale = 1 - p * 0.04;
        const opacity = Math.max(0, 1 - p * 0.55);
        const translateY = p * 42;

        canvas.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        canvas.style.opacity = opacity.toFixed(3);
      }
      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(onScroll);
        ticking = true;
      }
    }, { passive: true });
  }

  // 5. Live Local Clock
  function initClock() {
    const clockEl = document.querySelector('[data-clock]');
    if (!clockEl) return;

    function update() {
      const timeStr = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(new Date());
      clockEl.textContent = `${timeStr} IST · Bengaluru, India`;
    }

    update();
    setInterval(update, 10000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initMacDoodleCanvas();
      initKineticTypography();
      initMacTilt();
      initScrollHandover();
      initClock();
    });
  } else {
    initMacDoodleCanvas();
    initKineticTypography();
    initMacTilt();
    initScrollHandover();
    initClock();
  }
})();
