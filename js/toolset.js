/* Three collaborators carry the seven tool marks into the sentence. */
(() => {
  const kit = document.querySelector('[data-kit]');
  if (!kit || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = kit.querySelector('[data-kit-stage]');
  const line = kit.querySelector('[data-kit-line]');
  const chips = [...kit.querySelectorAll('[data-chip]')];
  const cursors = [...kit.querySelectorAll('[data-kit-cursor]')];
  if (chips.length !== 7 || cursors.length !== 3) return;
  kit.classList.add('is-live');

  const flies = chips.map(chip => {
    const fly = document.createElement('span');
    fly.className = 'kit__fly';
    fly.hidden = true;
    fly.setAttribute('aria-hidden', 'true');
    fly.append(...[...chip.children].map(child => child.cloneNode(true)));
    stage.append(fly);
    return fly;
  });
  const groups = [[0, 3, 6], [1, 4], [2, 5]];
  const starts = [0, 220, 440];
  const travel = 720, hold = 150, leave = 380, step = travel + hold + leave;
  let started = false, start = 0, frame = 0;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => {
    const t = clamp(x);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const origin = (index, width, height) => [
    [-58, height * .42], [width + 48, height * .2], [width * .57, height + 50]
  ][index];
  const position = (element, x, y) => {
    element.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  };

  let bounds = { left: 0, top: 0, width: 1, height: 1 };
  let size = 44;
  let targets = [];
  const opened = new Array(chips.length).fill(false);
  const landed = new Array(chips.length).fill(false);

  function measureChips() {
    size = parseFloat(getComputedStyle(line).fontSize) * 1.08;
    stage.style.setProperty('--chip', `${size}px`);
    chips.forEach((c) => c.classList.add('is-open'));
    bounds = stage.getBoundingClientRect();
    targets = chips.map((chip) => {
      const rect = chip.getBoundingClientRect();
      return [rect.left - bounds.left + rect.width / 2, rect.top - bounds.top + rect.height / 2];
    });
    chips.forEach((c, i) => { if (!opened[i]) c.classList.remove('is-open'); });
  }
  addEventListener('resize', measureChips, { passive: true });

  function draw(now) {
    const elapsed = (now - start) / 1000;
    groups.forEach((group, groupIndex) => {
      const cursor = cursors[groupIndex];
      const home = origin(groupIndex, bounds.width, bounds.height);
      const time = elapsed - starts[groupIndex] / 1000;
      const item = Math.floor(time / (step / 1000));
      if (time < 0 || item >= group.length) {
        cursor.style.opacity = '0';
        return;
      }
      const phase = time * 1000 - item * step;
      const index = group[item];
      const chip = chips[index];
      const fly = flies[index];
      if (!opened[index] && phase > travel * .58) {
        opened[index] = true;
        chip.classList.add('is-open');
      }
      const target = targets[index] || [bounds.width / 2, bounds.height / 2];
      const arriving = ease(phase / travel);
      const departing = ease((phase - travel - hold) / leave);
      const x = phase < travel + hold ? mix(home[0], target[0], arriving) : mix(target[0], home[0], departing);
      const y = phase < travel + hold ? mix(home[1], target[1], arriving) - Math.sin(Math.PI * arriving) * size : mix(target[1], home[1], departing);
      cursor.style.opacity = String(Math.min(1, time * 4, phase < travel + hold ? 1 : 1 - departing));
      position(cursor, x + size * .45, y + size * .4);
      if (phase < travel + hold * .5) {
        fly.hidden = false;
        position(fly, x - size / 2, y - size / 2);
      } else {
        fly.hidden = true;
        if (!landed[index]) {
          landed[index] = true;
          chip.classList.add('is-in');
        }
      }
    });
    const finish = Math.max(...groups.map((group, index) => starts[index] + group.length * step));
    if (elapsed * 1000 < finish + 100) frame = requestAnimationFrame(draw);
    else cursors.forEach(cursor => cursor.style.opacity = '0');
  }
  const observer = new IntersectionObserver(entries => {
    if (started || !entries.some(entry => entry.isIntersecting)) return;
    started = true;
    observer.disconnect();
    measureChips();
    start = performance.now();
    frame = requestAnimationFrame(draw);
  }, { threshold: .15 });
  observer.observe(line);
})();
