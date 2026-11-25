/**
 * hero-craft.js
 * Tactile micro-interactions, smooth scroll trigger handover to #work.
 * Pure vanilla JS, 60/120fps GPU acceleration, zero dependencies.
 */
(() => {
  // 1. Smooth Scroll Trigger Handover between Hero and Work section
  function initHeroScrollTrigger() {
    const hero = document.querySelector('[data-hero]');
    const canvas = document.querySelector('.hero__canvas');
    const workSection = document.querySelector('[data-work]');
    const scrollCue = document.querySelector('.hero__scroll-cue');

    if (!hero || !canvas || !workSection) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Smooth click glide from Hero to Work
    if (scrollCue) {
      scrollCue.addEventListener('click', (e) => {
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

    function updateParallax() {
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight;

      if (scrollY <= heroHeight + 50) {
        const progress = Math.min(1, Math.max(0, scrollY / heroHeight));
        // Receding card physics: subtle scale down and soft opacity fade
        const scale = 1 - progress * 0.045;
        const opacity = 1 - progress * 0.6;
        const translateY = progress * 48; // soft parallax resistance

        canvas.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        canvas.style.opacity = opacity.toFixed(3);
      } else {
        canvas.style.opacity = '0';
      }
      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });

    updateParallax();
  }

  // 2. Subtle Magnetic Pointer Interaction on Action Links
  function initMagneticLinks() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return; // ignore touch screens

    const magnets = document.querySelectorAll('.hero__scroll-cue');
    magnets.forEach((el) => {
      let isHovered = false;

      el.addEventListener('pointerenter', () => { isHovered = true; });
      el.addEventListener('pointerleave', () => {
        isHovered = false;
        el.style.transform = '';
      });

      el.addEventListener('pointermove', (e) => {
        if (!isHovered) return;
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const deltaX = (e.clientX - centerX) * 0.25;
        const deltaY = (e.clientY - centerY) * 0.25;
        el.style.transform = `translate3d(${deltaX.toFixed(2)}px, ${deltaY.toFixed(2)}px, 0)`;
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initHeroScrollTrigger();
      initMagneticLinks();
    });
  } else {
    initHeroScrollTrigger();
    initMagneticLinks();
  }
})();
