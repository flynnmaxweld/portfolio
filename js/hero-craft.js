/**
 * hero-craft.js
 * Minimal, Spacious & Aesthetic: Kinetic Typography Physics & Scroll Trigger.
 * Pure vanilla JS, 120fps spring physics simulation, zero external dependencies.
 */
(() => {
  // 1. Kinetic Typography Spring Physics
  function initKineticTypography() {
    const chars = document.querySelectorAll('[data-char]');
    const hero = document.querySelector('[data-hero]');
    if (!chars.length || !hero) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return; // Touch devices fallback to hover styles

    // State for each character: current and target displacement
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

    let mouseX = -9999;
    let mouseY = -9999;
    let isTracking = false;
    let animId = null;

    hero.addEventListener('pointerenter', () => { isTracking = true; });
    hero.addEventListener('pointerleave', () => {
      isTracking = false;
      charStates.forEach(s => {
        s.targetX = 0;
        s.targetY = 0;
        s.targetRot = 0;
      });
    });

    hero.addEventListener('pointermove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;

      charStates.forEach((state) => {
        const rect = state.el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = mouseX - centerX;
        const dy = mouseY - centerY;
        const dist = Math.hypot(dx, dy);

        const radius = 220; // magnetic influence radius

        if (dist < radius && isTracking) {
          const power = Math.pow(1 - dist / radius, 1.8);
          // Gently attract toward pointer with slight tilt
          state.targetX = (dx / dist) * power * 24;
          state.targetY = (dy / dist) * power * 18;
          state.targetRot = (dx / radius) * power * 14;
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

    // Spring physics loop
    const k = 140; // stiffness
    const c = 16;  // damping
    let lastTime = performance.now();

    function updatePhysics(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;

      let hasActiveMotion = false;

      charStates.forEach((s) => {
        // X-axis spring
        const fx = -k * (s.x - s.targetX) - c * s.vx;
        s.vx += fx * dt;
        s.x += s.vx * dt;

        // Y-axis spring
        const fy = -k * (s.y - s.targetY) - c * s.vy;
        s.vy += fy * dt;
        s.y += s.vy * dt;

        // Rotation spring
        const fRot = -k * (s.rot - s.targetRot) - c * s.vRot;
        s.vRot += fRot * dt;
        s.rot += s.vRot * dt;

        // Check if settled
        if (
          Math.abs(s.vx) > 0.01 || Math.abs(s.x - s.targetX) > 0.01 ||
          Math.abs(s.vy) > 0.01 || Math.abs(s.y - s.targetY) > 0.01 ||
          Math.abs(s.vRot) > 0.01
        ) {
          hasActiveMotion = true;
        }

        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) rotate(${s.rot.toFixed(2)}deg)`;
      });

      if (hasActiveMotion || isTracking) {
        animId = requestAnimationFrame(updatePhysics);
      } else {
        animId = null;
      }
    }
  }

  // 2. Smooth Scroll Trigger Handover to #work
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
        // Subtle, elegant compression of the hero frame as work rises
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

  // 3. Live Time Clock on Status Pill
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
      clockEl.textContent = `· ${timeStr} IST · Bengaluru, IN`;
    }

    update();
    setInterval(update, 10000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initKineticTypography();
      initScrollHandover();
      initClock();
    });
  } else {
    initKineticTypography();
    initScrollHandover();
    initClock();
  }
})();
