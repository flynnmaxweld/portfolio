/**
 * hero-craft.js
 * Flynn Maxwel Hero Section:
 * 1. 3D Spring Perspective Tilt on the Acrylic Macintosh
 * 2. Floating Animated Sine Wave on CRT Screen with interactive pulse
 * 3. Smooth Scroll Handover into #work WebGL Gallery
 * 4. Quiet Dock Navigation auto-reveal on scroll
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
      targetRotY = Math.max(-7, Math.min(7, dx * 6));
      targetRotX = Math.max(-5, Math.min(5, -dy * 5));

      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(updateTilt);
      }
    });
  }

  // 2. Interactive Sine Wave Ripple on Click
  function initWaveInteraction() {
    const pcWrapper = document.querySelector('[data-hero-pc]');
    const waveLine = document.querySelector('.hero__wave-line');
    if (!pcWrapper || !waveLine) return;

    pcWrapper.addEventListener('click', () => {
      waveLine.style.animation = 'none';
      void waveLine.offsetHeight; // trigger reflow
      waveLine.style.animation = 'waveFloat 1.2s ease-in-out 3 alternate';
      setTimeout(() => {
        waveLine.style.animation = 'waveFloat 3.6s ease-in-out infinite alternate';
      }, 3600);
    });
  }

  // 3. Smooth Scroll Handover into #work & Dock Reveal
  function initScrollHandover() {
    const hero = document.querySelector('[data-hero]');
    const head = document.querySelector('[data-hero-head]');
    const pcStage = document.querySelector('[data-hero-pc-stage]');
    const foot = document.querySelector('[data-hero-foot]');
    const workSection = document.querySelector('[data-work]');
    const dock = document.querySelector('.dock');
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

    let ticking = false;

    function onScroll() {
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight || window.innerHeight;

      // Reveal dock when leaving the hero frame
      if (dock) {
        if (scrollY > heroHeight * 0.4) {
          dock.classList.add('dock--visible');
        } else {
          dock.classList.remove('dock--visible');
        }
      }

      if (reduceMotion) {
        ticking = false;
        return;
      }

      if (scrollY <= heroHeight + 50) {
        const p = Math.min(1, Math.max(0, scrollY / (heroHeight * 0.75)));

        // Header slides up and gracefully fades
        if (head) {
          const headY = -p * 60;
          const headOpacity = Math.max(0, 1 - p * 1.4);
          head.style.transform = `translate3d(0, ${headY.toFixed(2)}px, 0)`;
          head.style.opacity = headOpacity.toFixed(3);
        }

        // The Macintosh zooms in toward the CRT screen
        if (pcStage) {
          const pcY = -p * 50;
          const pcScale = 1 + p * 0.2;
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
    
    // Initial check
    onScroll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initMacintosh3DTilt();
      initWaveInteraction();
      initScrollHandover();
    });
  } else {
    initMacintosh3DTilt();
    initWaveInteraction();
    initScrollHandover();
  }
})();
