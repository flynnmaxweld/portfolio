/**
 * Selected Work — Scroll-driven morphing project accordion.
 * Pure function of scroll progress p in [0, n - 1]:
 *   |d| = 0   expanded card (16:9 desktop, 4:5 mobile)
 *   |d| = 1   collapsed horizontal pill above (d < 0) or below (d > 0)
 *   |d| > 1   smoothly fades out past the adjacent pill
 */
(() => {
  const root = document.documentElement;
  const section = document.querySelector("[data-work]");
  if (!section) return;

  const stage = section.querySelector(".work__stage");
  const lane = section.querySelector("[data-lane]");
  const slots = Array.from(section.querySelectorAll("[data-slot]"));
  const n = slots.length;
  if (!stage || !lane || !n) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const live = root.classList.contains("motion") && !reduce.matches;

  // Notify nav.js when #work is visible and gate scroll animation to nearby viewport
  let workNear = true;
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      workNear = entry.isIntersecting;
      document.dispatchEvent(new CustomEvent("work:visible", { detail: entry.isIntersecting }));
    },
    { rootMargin: "40% 0px", threshold: 0.01 }
  ).observe(section);

  if (!live) return;

  root.classList.add("work-stack");
  section.style.setProperty("--n", String(n));

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  let G = { vh: 0, lead: 0, step: 0, tail: 0 };
  let L = { x: 0, y: 0, w: 0, h: 0, bigW: 0, bigH: 0, slimW: 0, slimH: 0, gap: 20 };

  function measure() {
    const vh = stage.offsetHeight || innerHeight;
    const phone = innerWidth <= 760;
    G = {
      vh,
      lead: vh * 0.06,
      step: vh * (phone ? 0.55 : 0.68),
      tail: vh * 0.18,
    };
    section.style.setProperty("--work-h", `${vh + G.lead + (n - 1) * G.step + G.tail}px`);

    L.x = lane.offsetLeft;
    L.y = lane.offsetTop;
    L.w = lane.offsetWidth;
    L.h = lane.offsetHeight;
    L.gap = phone ? 14 : 22;
    L.slimH = clamp(L.h * 0.1, 56, phone ? 64 : 66);

    const room = Math.max(180, L.h - 2 * (L.slimH + L.gap));
    const ratio = phone ? 4 / 5 : 16 / 9;
    L.bigW = Math.min(L.w, room * ratio);
    L.bigH = Math.min(room, L.bigW / ratio);
    L.slimW = L.bigW * (phone ? 0.92 : 0.86);
  }

  let atP = 0;
  function boxAt(d) {
    const a = Math.min(1, Math.abs(d));
    const w = lerp(L.bigW, L.slimW, a);
    const h = lerp(L.bigH, L.slimH, a);
    const s = Math.sign(d);
    const near = L.bigH / 2 + L.gap + L.slimH / 2;
    const off = s * (near * a + (L.slimH + L.gap) * Math.max(0, Math.abs(d) - 1));
    // Lift the stack slightly when p is near 0 since no pill sits above the first card
    const lift = ((L.slimH + L.gap) * 0.5) * (1 - clamp(atP, 0, 1));
    const cx = L.x + L.w / 2;
    const cy = L.y + L.h / 2 - lift;

    return {
      x: cx - w / 2,
      y: cy + off - h / 2,
      w,
      h,
      a,
      o: 1 - smooth(1, 1.6, Math.abs(d)),
      peek: smooth(0.38, 0.82, a),
    };
  }

  function rawP() {
    const top = section.getBoundingClientRect().top;
    return (-top - G.lead) / G.step;
  }

  const progress = () => clamp(rawP(), 0, n - 1);

  let current = -1;
  function setCurrent(i) {
    if (i === current) return;
    current = i;
    slots.forEach((li, j) => {
      li.toggleAttribute("data-current", j === i);
      const a = li.querySelector(".slot__card");
      if (a) a.setAttribute("aria-current", j === i ? "true" : "false");
    });
  }

  let shown = 0;
  const lastNear = new Array(n).fill(null);
  const lastZ = new Array(n).fill("");
  function place(p) {
    atP = p;
    slots.forEach((li, i) => {
      const d = i - p;
      const b = boxAt(d);
      const st = li.style;
      st.setProperty("--x", `${b.x.toFixed(2)}px`);
      st.setProperty("--y", `${b.y.toFixed(2)}px`);
      st.setProperty("--w", `${b.w.toFixed(2)}px`);
      st.setProperty("--h", `${b.h.toFixed(2)}px`);
      st.setProperty("--a", b.a.toFixed(4));
      st.setProperty("--o", b.o.toFixed(4));
      st.setProperty("--peek", b.peek.toFixed(4));
      const isNear = Math.abs(d) < 1.3;
      if (lastNear[i] !== isNear) {
        lastNear[i] = isNear;
        li.toggleAttribute("data-near", isNear);
      }
      const z = String(10 - Math.round(Math.abs(d) * 2));
      if (lastZ[i] !== z) {
        lastZ[i] = z;
        li.style.zIndex = z;
      }
    });
    setCurrent(Math.round(p));
    shown = p;
  }

  let raf = 0;
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const target = progress();
    const k = 1 - Math.exp(-dt * 10);
    const next = Math.abs(target - shown) < 0.0005 ? target : shown + (target - shown) * k;
    place(next);
    raf = next === target ? 0 : requestAnimationFrame(frame);
  }

  function kick() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // Gentle settle when scrolling pauses between two projects; cancelled immediately on user input
  let restTimer = 0;
  let glide = 0;
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function glideTo(top, ms = 700) {
    cancelAnimationFrame(glide);
    const from = scrollY;
    const dist = top - from;
    if (Math.abs(dist) < 1) return;
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      scrollTo({ top: from + dist * easeIO(t), behavior: "instant" });
      glide = t < 1 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  }

  const stopGlide = () => {
    cancelAnimationFrame(glide);
    glide = 0;
  };

  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((ev) =>
    addEventListener(ev, stopGlide, { passive: true })
  );

  const coarse = matchMedia("(pointer: coarse)");
  function settle() {
    if (glide || coarse.matches) return;
    const raw = rawP();
    if (raw <= 0.02 || raw >= n - 1.02) return;
    const target = Math.round(raw);
    if (Math.abs(raw - target) < 0.004) return;
    glideTo(scrollY + (target - raw) * G.step, 420 + 360 * Math.abs(target - raw));
  }

  function syncWorkEntrance() {
    const y = Math.max(0, window.scrollY || 0);
    const vh = G.vh || innerHeight || 800;
    const headT = smooth(vh * 0.14, vh * 0.52, y);
    const stackT = smooth(vh * 0.22, vh * 0.62, y);
    section.style.setProperty("--work-head-o", headT.toFixed(3));
    section.style.setProperty("--work-head-y", `${((1 - headT) * 24).toFixed(1)}px`);
    section.style.setProperty("--work-stack-o", stackT.toFixed(3));
    section.style.setProperty("--work-stack-y", `${((1 - stackT) * 32).toFixed(1)}px`);
    section.style.setProperty("--work-stack-s", (0.975 + stackT * 0.025).toFixed(4));
  }

  function onScroll() {
    syncWorkEntrance();
    if (!workNear && !raf) return;
    kick();
    clearTimeout(restTimer);
    if (!glide && !coarse.matches) restTimer = setTimeout(settle, 260);
  }

  const offsetFor = (i) => section.getBoundingClientRect().top + scrollY + G.lead + i * G.step;

  function goTo(i, instant = false) {
    const idx = clamp(i, 0, n - 1);
    if (instant) {
      stopGlide();
      scrollTo({ top: offsetFor(idx), behavior: "instant" });
    } else {
      glideTo(offsetFor(idx), 620 + 180 * Math.min(2, Math.abs(idx - shown)));
    }
  }

  // Click on collapsed pill scrolls smoothly to that project; click on active card opens case study
  slots.forEach((li, i) => {
    const card = li.querySelector(".slot__card");
    if (!card) return;
    card.addEventListener("click", (e) => {
      if (i !== current) {
        e.preventDefault();
        goTo(i);
      }
    });
    card.addEventListener("focus", () => {
      if (i !== current && rawP() >= -0.2 && rawP() <= n - 0.8) {
        goTo(i, true);
      }
    });
  });

  section.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    if (rawP() < -0.2 || rawP() > n - 0.8) return;
    e.preventDefault();
    goTo(current + (e.key === "ArrowDown" ? 1 : -1));
  });

  function onResize() {
    measure();
    place(progress());
  }

  if (document.fonts) document.fonts.ready.then(onResize);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  new ResizeObserver(onResize).observe(lane);

  measure();
  place(progress());
  syncWorkEntrance();
})();
