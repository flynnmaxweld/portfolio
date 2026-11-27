/**
 * hero-craft.js
 * Flynn Maxwel Layered Hardware Specimen:
 * 1. 3D Spring Perspective Tilt on the Acrylic Macintosh with Parallax Backdrop Depth
 * 2. Interactive Dual-Mode CRT Screen: Toggle between dark glowing sine wave and 1984 "hello" stroke
 * 3. Smooth Scroll Handover into #work WebGL Gallery
 * 4. Dock Navigation reveal on scroll
 */
(() => {
  // 1. Interactive 3D Spring Tilt with Parallax Backdrop
  function initMacintosh3DTilt() {
    const stage = document.querySelector('[data-hero-pc-stage]');
    const pcWrapper = document.querySelector('[data-hero-pc]');
    const backdrop = document.querySelector('[data-hero-pc-backdrop]');
    const hero = document.querySelector('[data-hero]');

    if (!stage || !pcWrapper || !hero) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return; // Touch devices keep stable orientation

    let currentRotX = 0;
    let currentRotY = 0;
    let targetRotX = 0;
    let targetRotY = 0;
    let targetBackdropX = 0;
    let targetBackdropY = 0;
    let currentBackdropX = 0;
    let currentBackdropY = 0;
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

      // Parallax smooth interpolation
      currentBackdropX += (targetBackdropX - currentBackdropX) * 0.12;
      currentBackdropY += (targetBackdropY - currentBackdropY) * 0.12;

      // Apply 3D tilt to Macintosh
      pcWrapper.style.transform = `rotateX(${currentRotX.toFixed(2)}deg) rotateY(${currentRotY.toFixed(2)}deg)`;

      // Apply optical counter-parallax to background copper sphere
      if (backdrop) {
        backdrop.style.transform = `translate3d(${currentBackdropX.toFixed(2)}px, ${currentBackdropY.toFixed(2)}px, 0)`;
      }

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
      targetBackdropX = 0;
      targetBackdropY = 0;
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

      // Subtle, physical 3D perspective tilt
      targetRotY = Math.max(-7, Math.min(7, dx * 6.5));
      targetRotX = Math.max(-5, Math.min(5, -dy * 5));

      // Optical counter-parallax: disk moves subtly behind the glass
      targetBackdropX = -dx * 18;
      targetBackdropY = -dy * 12;

      if (!animId) {
        lastTime = performance.now();
        animId = requestAnimationFrame(updateTilt);
      }
    });
  }

  // 2. Interactive Dual-Mode CRT Screen: Toggle between Sine Wave and 1984 "hello"
  function initScreenToggle() {
    const pcWrapper = document.querySelector('[data-hero-pc]');
    const display = document.querySelector('[data-pc-display]');
    const waveLine = document.querySelector('.hero__wave-line');
    const helloPath = document.querySelector('.hero__pc-hello path');

    if (!pcWrapper || !display) return;

    pcWrapper.addEventListener('click', () => {
      const currentMode = display.getAttribute('data-mode') || 'wave';
      const nextMode = currentMode === 'wave' ? 'hello' : 'wave';
      display.setAttribute('data-mode', nextMode);

      if (nextMode === 'hello' && helloPath) {
        // Trigger cursive stroke redraw
        helloPath.style.animation = 'none';
        void helloPath.offsetHeight;
        helloPath.style.animation = 'draw-hello 2.2s cubic-bezier(0.16, 1, 0.3, 1) forwards';
      } else if (nextMode === 'wave' && waveLine) {
        // Ripple excitation on returning to wave
        waveLine.style.animation = 'none';
        void waveLine.offsetHeight;
        waveLine.style.animation = 'waveFloat 1.2s ease-in-out 2 alternate';
        setTimeout(() => {
          waveLine.style.animation = 'waveFloat 3.6s ease-in-out infinite alternate';
        }, 2400);
      }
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
    const cues = document.querySelectorAll('[data-scroll-cue]');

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

    cues.forEach(cue => cue.addEventListener('click', scrollToWork));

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
          const pcScale = 1 + p * 0.18;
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
      initScreenToggle();
      initScrollHandover();
    });
  } else {
    initMacintosh3DTilt();
    initScreenToggle();
    initScrollHandover();
  }
})();
