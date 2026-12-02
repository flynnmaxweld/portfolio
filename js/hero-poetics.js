/**
 * Hero Motion Poetics — Cinematic ASCII Light & Topography Field (js/hero-poetics.js)
 * Renders a slow-drifting, pointer-reactive ASCII typographic field in warm stone,
 * terracotta, and ink tones on warm paper, with automatic off-screen pause.
 */
(() => {
  const hero = document.querySelector("[data-hero]");
  const canvas = document.querySelector("[data-hero-poetics]");
  if (!hero || !canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // Curated density ramp from airy punctuation to dense architectural glyphs
  const GLYPHS = "  .,·:;~=+*#%@";
  const GLYPH_COUNT = GLYPHS.length;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cols = 0;
  let rows = 0;
  let cellW = 11;
  let cellH = 18;
  let fontSize = 13;

  // Pointer state (normalized 0..1, smoothed)
  let targetMx = 0.5;
  let targetMy = 0.45;
  let mx = 0.5;
  let my = 0.45;
  let pointerActive = 0;
  let targetPointerActive = 0;

  let rafId = 0;
  let isVisible = true;
  let startTime = performance.now();

  // Fast deterministic 2D value noise
  function hash(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y) {
    let v = 0;
    let a = 0.5;
    for (let i = 0; i < 3; i++) {
      v += a * noise(x, y);
      const nx = x * 1.62 - y * 1.21 + 17.1;
      const ny = x * 1.21 + y * 1.62 + 31.7;
      x = nx;
      y = ny;
      a *= 0.5;
    }
    return v;
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive grid density
    fontSize = width < 640 ? 11 : width < 1024 ? 12 : 13;
    cellW = Math.round(fontSize * 0.82);
    cellH = Math.round(fontSize * 1.38);
    cols = Math.ceil(width / cellW) + 1;
    rows = Math.ceil(height / cellH) + 1;

    ctx.font = `400 ${fontSize}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
  }

  function renderFrame(now) {
    const t = (now - startTime) * 0.00028;

    // Smooth pointer interpolation
    mx += (targetMx - mx) * 0.06;
    my += (targetMy - my) * 0.06;
    pointerActive += (targetPointerActive - pointerActive) * 0.05;

    ctx.clearRect(0, 0, width, height);

    const aspect = width / Math.max(1, height);

    for (let r = 0; r < rows; r++) {
      const ny = r / rows;
      const y = r * cellH;

      for (let c = 0; c < cols; c++) {
        const nx = c / cols;
        const x = c * cellW;

        // Centered aspect-corrected coordinates
        const px = (nx - 0.5) * aspect;
        const py = ny - 0.5;

        // Flowing topographic field
        const q = fbm(px * 2.1 + t * 0.7, py * 2.1 - t * 0.45);
        const w = fbm(px * 2.8 - q * 1.2 + t * 0.35, py * 2.8 + q * 1.1 + t * 0.5);

        // Cinematic diagonal light sweep
        const sweep = Math.sin((nx * 1.4 - ny * 0.9) * Math.PI + t * 1.8) * 0.5 + 0.5;
        const ridge = Math.pow(Math.max(0, w * 0.75 + sweep * 0.25), 1.35);

        // Pointer light & ripple
        const dx = (nx - mx) * aspect;
        const dy = ny - my;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const cursorGlow = pointerActive * Math.exp(-dist * dist * 10.0);

        // Soft calm clearing around the center headline for effortless legibility
        const centerDist = Math.sqrt((px * 0.72) ** 2 + (py * 1.35) ** 2);
        const centerMask = Math.min(1, Math.max(0.14, (centerDist - 0.16) / 0.34));

        // Subtle vignette toward extreme corners
        const edgeFade = 1 - Math.min(0.45, Math.max(0, (Math.abs(nx - 0.5) * 1.2 + Math.abs(ny - 0.5) * 1.2 - 0.75) * 0.6));

        let intensity = (ridge * 0.88 + cursorGlow * 0.65) * centerMask * edgeFade;
        intensity = Math.max(0, Math.min(1, intensity));

        const idx = Math.floor(intensity * (GLYPH_COUNT - 1));
        if (idx <= 0) continue;

        const ch = GLYPHS[idx];

        // Color grading: warm stone -> burnt sienna/terracotta -> deep ink
        if (cursorGlow > 0.22 || ridge > 0.68) {
          const alpha = Math.min(0.72, 0.22 + intensity * 0.55);
          ctx.fillStyle = `rgba(166, 75, 42, ${alpha.toFixed(3)})`; // #A64B2A terracotta
        } else if (ridge > 0.45) {
          const alpha = Math.min(0.48, 0.14 + intensity * 0.38);
          ctx.fillStyle = `rgba(138, 129, 120, ${alpha.toFixed(3)})`; // warm stone
        } else {
          const alpha = Math.min(0.28, 0.08 + intensity * 0.22);
          ctx.fillStyle = `rgba(58, 53, 48, ${alpha.toFixed(3)})`; // soft ink
        }

        ctx.fillText(ch, x, y);
      }
    }
  }

  function loop(now) {
    if (!isVisible) return;
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (reduce.matches) {
      renderFrame(startTime);
      return;
    }
    if (!rafId && isVisible) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Pointer tracking
  hero.addEventListener("pointermove", (e) => {
    const rect = hero.getBoundingClientRect();
    targetMx = (e.clientX - rect.left) / Math.max(1, rect.width);
    targetMy = (e.clientY - rect.top) / Math.max(1, rect.height);
    targetPointerActive = 1;
  }, { passive: true });

  hero.addEventListener("pointerleave", () => {
    targetPointerActive = 0;
  }, { passive: true });

  // Pause when off-screen
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
      if (isVisible) start();
      else stop();
    }, { threshold: 0.02 });
    io.observe(hero);
  }

  window.addEventListener("resize", () => {
    resize();
    if (reduce.matches) renderFrame(startTime);
  }, { passive: true });

  reduce.addEventListener("change", () => {
    stop();
    start();
  });

  resize();
  start();
})();
