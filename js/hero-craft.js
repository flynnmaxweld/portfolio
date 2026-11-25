/**
 * hero-craft.js
 * Concept 1: Card Peek & Expand Transition.
 * GPU-accelerated scroll trigger linking hero card into the #work gallery.
 */
(() => {
  function initCardPeekTransition() {
    const hero = document.querySelector('[data-hero]');
    const head = document.querySelector('[data-hero-head]');
    const cardWrap = document.querySelector('[data-hero-peek]');
    const card = document.querySelector('[data-hero-card]');
    const workSection = document.querySelector('[data-work]');
    const cues = document.querySelectorAll('[data-scroll-cue], [data-hero-card]');

    if (!hero || !workSection) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Smooth click glide from Hero card into Work gallery
    cues.forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const targetTop = workSection.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: targetTop,
          behavior: reduceMotion ? 'auto' : 'smooth'
        });
      });
    });

    if (reduceMotion) return;

    let ticking = false;

    function updateCardExpansion() {
      const scrollY = window.scrollY;
      const heroHeight = hero.offsetHeight || window.innerHeight;
      const handoverDist = Math.max(300, heroHeight * 0.75);

      if (scrollY <= heroHeight + 50) {
        const p = Math.min(1, Math.max(0, scrollY / handoverDist));

        // Header slides up and gracefully dissolves
        if (head) {
          const headY = -p * 80;
          const headOpacity = Math.max(0, 1 - p * 1.4);
          head.style.transform = `translate3d(0, ${headY.toFixed(2)}px, 0)`;
          head.style.opacity = headOpacity.toFixed(3);
        }

        // Card lifts upward and expands into center stage
        if (card) {
          const cardY = -p * 110;
          const cardScale = 1 + p * 0.06;
          card.style.transform = `translate3d(0, ${cardY.toFixed(2)}px, 0) scale(${cardScale.toFixed(4)})`;
        }
      }

      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateCardExpansion);
        ticking = true;
      }
    }, { passive: true });

    updateCardExpansion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCardPeekTransition);
  } else {
    initCardPeekTransition();
  }
})();
