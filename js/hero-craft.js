/**
 * hero-craft.js
 * Vintage Transparent Macintosh: 3D Spring Tilt & Smooth Scroll Handover into #work.
 * Pure vanilla JS, 120fps GPU accelerated, zero external dependencies.
 */
(() => {
  // 1. Interactive 3D Spring Tilt on the Macintosh
  function initMacintosh3DTilt() {
    const stage = document.querySelector('[data-hero-pc-stage]');
    const pcWrapper = document.querySelector('[data-hero-pc]');
    const hero = document.querySelector('[data-hero]');

    if (!stage || !pcWrapper || !hero) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return; // Touch devices keep static orientation

    let currentRotX = 0;
    let currentRotY = 0;
    let targetRotX = 0;
    let targetRotY = 0;
    let vx = 0;
    let vy = 0;
    let isHovering = false;
    let animId = null;

    const k = 120; // spring stiffness
    const c = 16;  // spring damping
    let lastTime = performance.now();

    function updateTilt(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;

      // X rotation spring
      const fx = -k * (currentRotX - targetRotX) - c * vx;
      vx += fx * dt;
      currentRotX += vx * dt;

      // Y rotation spring
      const fy = -k * (currentRotY - targetRotY) - c * vy;
      vy += fy * dt;
      currentRotY += vy * dt;

      pcWrapper.style.transform = `rotateX(${currentRotX.toFixed(2)}deg) rotateY(${currentRotY.toFixed(2)}deg)`;

      if (isHovering || Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01 || Math.abs(currentRotX - targetRotX) > 0.01) {
        animId = requestAnimationFrame(updateTilt);
      } else {
        animId = null;
      }
    }

    hero.addEventListener('pointerenter', () => { isHovering = true; });
    hero.addEventListener('pointerleave', () => {
      isHovering = false;
      targetRotX = 0;
      targetRotY = 0;
      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(updateTilt);
      }
    });

    hero.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = (e.clientX - centerX) / (window.innerWidth / 2);
      const dy = (e.clientY - centerY) / (window.innerHeight / 2);

      // Subtle, tactile 3D perspective tilt
      targetRotY = Math.max(-8, Math.min(8, dx * 7));
      targetRotX = Math.max(-6, Math.min(6, -dy * 5));

      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(updateTilt);
      }
    });
  }

  // 2. Interactive "hello" Drawing & Re-play
  function initHelloReplay() {
    const pcWrapper = document.querySelector('[data-hero-pc]');
    const helloPath = document.querySelector('.hero__pc-hello path');
    if (!pcWrapper || !helloPath) return;

    pcWrapper.addEventListener('click', () => {
      // Re-trigger the handwritten stroke animation
      helloPath.style.animation = 'none';
      void helloPath.offsetHeight; // trigger reflow
      helloPath.style.animation = 'draw-hello 1.8s cubic-bezier(0.16, 1, 0.3, 1) forwards';
    });
  }

  // 3. Smooth Scroll Handover & Zoom Handover to #work
  function initScrollHandover() {
    const hero = document.querySelector('[data-hero]');
    const head = document.querySelector('[data-hero-head]');
    const pcStage = document.querySelector('[data-hero-pc-stage]');
    const foot = document.querySelector('[data-hero-foot]');
    const workSection = document.querySelector('[data-work]');
    const cue = document.querySelector('[data-scroll-cue]');

    if (!hero || !workSection) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Smooth navigation into #work
    function scrollToWork(e) {
      if (e) e.preventDefault();
      const targetTop = workSection.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: targetTop,
        behavior: reduceMotion ? 'auto' : 'smooth'
      });
    }

    if (cue) cue.addEventListener('click', scrollToWork);

    if (reduceMotion) return;

    let ticking = false;

    function onScroll() {
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight || window.innerHeight;

      if (scrollY <= heroHeight + 50) {
        const p = Math.min(1, Math.max(0, scrollY / (heroHeight * 0.75)));

        // Header slides up and gracefully fades
        if (head) {
          const headY = -p * 70;
          const headOpacity = Math.max(0, 1 - p * 1.4);
          head.style.transform = `translate3d(0, ${headY.toFixed(2)}px, 0)`;
          head.style.opacity = headOpacity.toFixed(3);
        }

        // The Macintosh zooms in toward the CRT screen on the stage container
        if (pcStage) {
          const pcY = -p * 60;
          const pcScale = 1 + p * 0.22;
          pcStage.style.transform = `translate3d(0, ${pcY.toFixed(2)}px, 0) scale(${pcScale.toFixed(4)})`;
        }

        if (foot) {
          foot.style.opacity = Math.max(0, 1 - p * 1.5).toFixed(3);
        }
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

  // 4. Live Clock on Status Pill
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
      initMacintosh3DTilt();
      initHelloReplay();
      initScrollHandover();
      initClock();
    });
  } else {
    initMacintosh3DTilt();
    initHelloReplay();
    initScrollHandover();
    initClock();
  }
})();
