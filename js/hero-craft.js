/**
 * hero-craft.js
 * Tactile micro-interactions and live status clock for Max's portfolio hero.
 * Pure vanilla JS, 60fps spring physics simulation, zero external dependencies.
 */
(() => {
  // 1. Live Local Time Clock (Bengaluru, IN / UTC +5:30)
  function initClock() {
    const timeEl = document.querySelector('[data-live-time]');
    if (!timeEl) return;

    function update() {
      const now = new Date();
      // Formatter for Asia/Kolkata timezone
      const timeStr = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(now);
      timeEl.textContent = `${timeStr} IST`;
    }

    update();
    setInterval(update, 1000);
  }

  // 2. Interactive Spring Physics Specimen
  // Simulates an authentic damped harmonic oscillator (Hooke's Law: F = -k*x - c*v)
  function initSpringSpecimen() {
    const track = document.querySelector('[data-spring-track]');
    const knob = document.querySelector('[data-spring-knob]');
    const telemetry = document.querySelector('[data-spring-val]');
    if (!track || !knob) return;

    let targetX = 0; // 0 (left) or 1 (right)
    let currentX = 0;
    let velocity = 0;
    let isDragging = false;
    let animId = null;

    // Physics parameters: critically damped spring feel
    const k = 160;  // stiffness
    const c = 22;   // damping

    function getTrackWidth() {
      return track.clientWidth - knob.clientWidth;
    }

    function render(pos) {
      const maxW = getTrackWidth();
      const px = pos * maxW;
      knob.style.transform = `translate3d(${px.toFixed(2)}px, 0, 0)`;
      if (telemetry) {
        telemetry.textContent = pos < 0.5 ? 'State: Idle' : 'State: Engaged';
      }
    }

    let lastTime = performance.now();

    function step(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;

      if (!isDragging) {
        const force = -k * (currentX - targetX);
        const dampingForce = -c * velocity;
        const accel = force + dampingForce;

        velocity += accel * dt;
        currentX += velocity * dt;

        // Stop simulation when settled
        if (Math.abs(velocity) < 0.0005 && Math.abs(currentX - targetX) < 0.0005) {
          currentX = targetX;
          velocity = 0;
          render(currentX);
          animId = null;
          return;
        }
      }

      render(currentX);
      animId = requestAnimationFrame(step);
    }

    function wakeSpring() {
      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(step);
      }
    }

    // Click track to toggle
    track.addEventListener('click', (e) => {
      if (isDragging) return;
      targetX = targetX === 0 ? 1 : 0;
      wakeSpring();
    });

    // Pointer Drag
    knob.addEventListener('pointerdown', (e) => {
      isDragging = true;
      knob.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startPos = currentX;
      const maxW = getTrackWidth() || 1;

      function onPointerMove(moveEvent) {
        if (!isDragging) return;
        const delta = (moveEvent.clientX - startX) / maxW;
        currentX = Math.max(0, Math.min(1, startPos + delta));
        render(currentX);
      }

      function onPointerUp(upEvent) {
        isDragging = false;
        knob.releasePointerCapture(upEvent.pointerId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        // Snap to nearest side
        targetX = currentX > 0.5 ? 1 : 0;
        wakeSpring();
      }

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    });

    render(0);
  }

  // 3. Tactile Card Selection Specimen
  function initSpecimenTabs() {
    const cards = document.querySelectorAll('[data-specimen-card]');
    if (!cards.length) return;

    cards.forEach((card) => {
      card.addEventListener('click', () => {
        cards.forEach(c => c.classList.remove('is-active'));
        card.classList.add('is-active');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initClock();
      initSpringSpecimen();
      initSpecimenTabs();
    });
  } else {
    initClock();
    initSpringSpecimen();
    initSpecimenTabs();
  }
})();
