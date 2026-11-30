/* Scroll-driven About statements. All positions derive from scroll progress,
   so the same movement plays backwards when returning to the hero. */
(() => {
  const story = document.querySelector('[data-story]');
  if (!story || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = story.querySelector('.story__stage');
  const lines = [...story.querySelectorAll('[data-line]')];
  const label = story.querySelector('[data-story-label]');
  const meet = story.querySelector('[data-meet]');
  const picture = story.querySelector('[data-meet-pic]');
  const portrait = story.querySelector('[data-portrait]');
  const copy = story.querySelector('[data-meet-text]');
  const character = story.querySelector('[data-story-me]');
  if (lines.length !== 3 || !stage) return;

  const desktop = matchMedia('(min-width: 761px)');
  let isLive = false;

  const words = lines.map(line => {
    const parts = line.textContent.trim().split(/\s+/);
    const inner = [];
    line.replaceChildren(...parts.flatMap((part, index) => {
      const mask = document.createElement('span');
      const word = document.createElement('span');
      mask.className = 'w';
      word.textContent = part;
      word.style.setProperty('--wi', String(index));
      mask.append(word);
      inner.push(word);
      return index ? [' ', mask] : [mask];
    }));
    return inner;
  });

  const clamp = x => Math.max(0, Math.min(1, x));
  const range = (x, a, b) => clamp((x - a) / (b - a));
  const ease = x => x * x * (3 - 2 * x);
  const out = x => 1 - Math.pow(1 - x, 3);
  const windows = [[-.24, -.04, .12, .20], [.16, .27, .36, .44], [.40, .51, null, null]];
  let height = innerHeight, typeSize = 60, targetSize = 60, last = null, raf = 0, active = false;

  function syncMode() {
    isLive = desktop.matches;
    story.classList.toggle('is-live', isLive);
    story.classList.toggle('is-mobile-anim', !isLive);
    if (!isLive) {
      raf = 0;
      lines.forEach((line, index) => {
        line.style.removeProperty('visibility');
        line.style.removeProperty('transform');
        words[index].forEach(w => w.style.removeProperty('transform'));
      });
      label.style.removeProperty('opacity');
      meet.style.removeProperty('visibility');
      picture.style.removeProperty('transform');
      if (character) {
        character.style.removeProperty('opacity');
        character.style.removeProperty('transform');
      }
      if (copy) {
        copy.style.removeProperty('opacity');
        copy.style.removeProperty('transform');
      }
    }
  }

  // Mobile reveal choreography: statements, portrait, and bio animate in as you scroll
  if ('IntersectionObserver' in window) {
    const mobileTargets = [...lines, picture, copy].filter(Boolean);
    const mobileIo = new IntersectionObserver((entries) => {
      if (isLive) return;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        if (entry.target === picture && portrait) portrait.classList.add('is-in');
        mobileIo.unobserve(entry.target);
      });
    }, { threshold: 0.18 });
    mobileTargets.forEach((el) => mobileIo.observe(el));
  }

  function measure() {
    syncMode();
    if (!isLive) return;
    height = stage.clientHeight;
    typeSize = parseFloat(getComputedStyle(lines[2]).fontSize) || 60;
    const probe = document.createElement('span');
    probe.style.fontSize = 'var(--t-h1)';
    stage.append(probe);
    targetSize = parseFloat(getComputedStyle(probe).fontSize) || 60;
    probe.remove();
    last = progress();
    paint(last);
    schedule();
  }
  function progress() {
    const rect = story.getBoundingClientRect();
    return clamp(-rect.top / Math.max(1, rect.height - innerHeight));
  }
  function paint(p) {
    if (!isLive) return;
    lines.forEach((line, index) => {
      const [start, enterEnd, exitStart, exitEnd] = windows[index];
      words[index].forEach((word, order) => {
        const delay = order * .014;
        const enter = out(range(p, start + delay, enterEnd + delay));
        const exit = exitStart === null ? 0 : ease(range(p, exitStart + delay, exitEnd + delay));
        word.style.transform = `translate3d(0, ${((1 - enter - exit) * 112).toFixed(2)}%, 0)`;
      });
      line.style.visibility = p < start - .02 || (exitEnd !== null && p > exitEnd + .06) ? 'hidden' : '';
    });

    const isPhone = innerWidth <= 760;
    const lift = ease(range(p, .57, .71));
    const scale = (1 - lift) + lift * targetSize / typeSize;
    const liftY = isPhone ? -.34 * height * lift : -.29 * height * lift;
    lines[2].style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    label.style.opacity = (1 - range(p, .55, .63)).toFixed(3);

    const reveal = out(range(p, .60, .79));
    meet.style.visibility = reveal > 0 ? '' : 'hidden';
    picture.style.transform = `translate3d(0, ${((1 - reveal) * height * .55).toFixed(1)}px, 0)`;
    if (portrait) portrait.classList.toggle('is-in', reveal > .85);
    if (character) {
      const amount = out(range(p, .72, .85));
      character.style.opacity = amount.toFixed(3);
      character.style.transform = `translate3d(0, ${((1 - amount) * 18).toFixed(2)}%, 0) scale(${(.92 + amount * .08).toFixed(4)})`;
    }
    if (copy) {
      const amount = out(range(p, .68, .83));
      copy.style.opacity = amount.toFixed(3);
      copy.style.transform = `translate3d(0, ${((1 - amount) * 28).toFixed(1)}px, 0)`;
    }
  }
  let lastT = 0;
  function frame(now) {
    raf = 0;
    if (!isLive) return;
    const target = progress();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    last = last === null ? target : last + (target - last) * (1 - Math.exp(-dt * 15));
    if (Math.abs(target - last) < .0002) last = target;
    paint(last);
    if (active && last !== target) raf = requestAnimationFrame(frame);
  }
  function schedule() {
    if (isLive && !raf && active) {
      lastT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(entries => {
    active = entries[entries.length - 1].isIntersecting;
    if (active && isLive) { last = null; schedule(); }
  }, { rootMargin: '30% 0px' }).observe(story);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', measure, { passive: true });
  desktop.addEventListener('change', measure);
  measure();
})();
