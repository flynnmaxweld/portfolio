/* Projects: a gallery that travels through a curved field of focus,
 * driven by the page's own scroll.
 *
 * On roomy screens the section is tall and its stage sticks inside it;
 * scroll progress through it becomes a position p along the row (0 = the
 * first project in focus, n - 1 = the last). It never stops between
 * projects, it only slows as each one comes into focus.
 * Every card then works out its own look from u, its distance to the focal
 * point (u = its index - p), through one function (optical):
 *   x  = centre + u * spacing             (the row slides sideways)
 *   y  = centre + curve * u^2             (a gentle bowl: lower to the sides)
 *   f  = 1 - smoothstep(0, 1.15, |u|)     (focus: 1 in the middle)
 *   scale, blur, opacity and tilt all follow f and u
 * So the blur belongs to each card as it moves, not to a side of the
 * screen. Pure function of scroll: it reverses and catches up exactly.
 * Phones and short screens: the same row, centred on the screen; the page's
 * scroll slides it (the section sticks while it does) and a sideways swipe
 * moves it too. Reduced motion: a plain swipe row.
 */
(() => {
  const root = document.documentElement;
  const section = document.querySelector("[data-work]");
  if (!section) return;
  const stage = section.querySelector(".work__stage");
  const cards = [...section.querySelectorAll("[data-card]")];
  const abouts = [...section.querySelectorAll("[data-about]")];
  const gotos = [...section.querySelectorAll("[data-goto]")];
  const counter = section.querySelector("[data-work-index]");
  const steps = [...section.querySelectorAll("[data-step]")];
  const n = cards.length;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const roomy = matchMedia("(min-width: 900px) and (min-height: 620px)");
  // phones: the same lens over the row as tablets, so the neighbours curve
  // away at the sides as you move from one project to the next
  const phone = matchMedia("(max-width: 760px)");

  // Opened straight from disk (file://), WebGL may not read the cards'
  // pictures. Then the lens waits for js/work-images.js (the same pictures
  // as data URIs, written by tools/make-work-images.py), swaps them in and
  // switches on; until then (or if it's missing) the cards bend in CSS.
  const shots = cards.map((li) => li.querySelector(".card3__body img")).filter(Boolean);
  // (once js/work-images.js has loaded, the lens runs even if a picture
  // isn't in it, e.g. a card's picture was renamed: that card then shows
  // its own picture, flat, over the bent panel, rather than every card
  // going flat)
  let diskLoaded = false;
  const picturesReadable = () => location.protocol !== "file:" || diskLoaded || shots.every((img) => img.src.startsWith("data:"));
  const here_ = document.currentScript && document.currentScript.src;
  function loadDiskPictures() {
    if (picturesReadable() || !here_) return;
    // not during the loader and the desk's build-in: decoding the pictures
    // takes a moment, so it waits until that is over and the page is idle
    // (watching the class itself, so it works whatever the loader is, and
    // even if it never says it's done: the <head> script's safety net
    // removes .greet too)
    if (root.classList.contains("greet")) {
      const mo = new MutationObserver(() => {
        if (root.classList.contains("greet")) return;
        mo.disconnect();
        setTimeout(loadDiskPictures, 1200);
      });
      mo.observe(root, { attributes: true, attributeFilter: ["class"] });
      return;
    }
    if ("requestIdleCallback" in window && !loadDiskPictures.idle) {
      loadDiskPictures.idle = true;
      requestIdleCallback(loadDiskPictures, { timeout: 1500 });
      return;
    }
    const tag = document.createElement("script");
    tag.src = here_.replace(/projects\.js(\?.*)?$/, "work-images.js");
    tag.onload = () => {
      const map = window.WORK_IMAGES || {};
      shots.forEach((img) => {
        const d = map[img.getAttribute("src")];
        if (d) img.src = d;
        else {
          img.closest(".card3__shot")?.classList.add("is-own");
          console.info(`Lens: ${img.getAttribute("src")} isn't in js/work-images.js yet; run python3 tools/make-work-images.py`);
        }
      });
      diskLoaded = true;
      setMode();
    };
    document.head.appendChild(tag);
  }

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // between projects the row slows into each one but never stops: a cosine
  // ease, mixed with a little straight-line travel
  const glide = (t) => lerp(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0.7);

  let live = false;
  let W = 1, H = 1, CW = 640, BODY = 400, CY = 400, GAP = 60;
  let lens = null, lensOn = false;
  // phones: the same lens over the swipe row, driven by its sideways scroll.
  // ROWY: where the panels' centres sit on the canvas (null on roomy screens)
  let rowLens = false, ROWY = null;
  let current = -1;

  // the first and last steps: the same speed as glide where they meet the
  // middle steps (slope 0.3), but easing all the way to rest at the ends of
  // the row (slope 0), so the travel doesn't start or stop with a jolt
  const SLOPE = 0.3;
  const easeIn = (t) => 3 * t * t - 2 * t * t * t + SLOPE * (t * t * t - t * t); // Hermite: 0 -> 1, slope 0 -> 0.3
  // the row position for a raw progress r (0..n-1)
  const rowAt = (r) => {
    if (r <= 0) return 0;
    const i = Math.floor(r);
    if (i >= n - 1) return n - 1;
    const t = r - i;
    if (n > 2 && i === 0) return easeIn(t);
    if (n > 2 && i === n - 2) return i + 1 - easeIn(1 - t);
    return i + glide(t);
  };

  // the optical field: a card's look at distance u from the focal point
  const LENS = {
    gap: 0.94, // centre to centre, as a share of the card's width
    curve: 0.075, // how far the bowl drops, as a share of the screen's height, at u = 1
    minScale: 0.74,
    maxBlur: 4.5, // px
    minOpacity: 0.62,
    tilt: 2.2, // deg per card of distance, along the curve
  };
  function optical(u) {
    const a = Math.abs(u);
    const f = 1 - smoothstep(0, 1.15, a);
    // with the lens (WebGL) the cards are drawn on the canvas, bent by where
    // they are on screen; the page's own cards only sit flat over them, for
    // links, focus and the header line
    if (lensOn) return { x: W / 2 + u * (CW + GAP), y: CY, s: 1, rz: 0, blur: 0, o: 1, f };
    return {
      x: W / 2 + u * CW * LENS.gap,
      y: CY + (LENS.curve * H * u * u) / (1 + 0.15 * u * u),
      s: LENS.minScale + (1 - LENS.minScale) * f,
      // tilt and the extra blur far out level off smoothly (no clamps)
      rz: 4 * Math.tanh((u * LENS.tilt) / 4),
      blur: LENS.maxBlur * Math.pow(1 - f, 1.3) + 2 * smoothstep(1.2, 2.2, a),
      o: (LENS.minOpacity + (1 - LENS.minOpacity) * f) * (1 - smoothstep(1.35, 2.05, a)),
      f,
    };
  }

  // Smooth hero dissolution: in-place fade and subtle scale recession (compositor-only)
  function getHeroDissolution(p) {
    if (p > -0.35) return { o: 0, s: 0.97, y: -22, blur: 0, visible: false, interactive: false };
    const th = clamp01((p - (-1.0)) / 0.65);
    const fade = smoothstep(0.0, 1.0, th);
    const o = 1.0 - fade;
    const s = 1.0 - 0.03 * fade;
    const y = -22 * fade;
    return {
      o,
      s,
      y,
      blur: 0,
      visible: o > 0.004,
      interactive: p <= -0.92,
    };
  }

  /* ---------- the lens: the cards on a curved field, in WebGL ----------
     One canvas behind the cards. Each card is a strip of 64 columns; the
     vertex shader stretches each column vertically by where it is on the
     screen (warp): flat through the middle, taller towards the edges, as if
     the row ran round the inside of a curve. The fragment shader blurs and
     fades by the same screen position, so a card sharpens as it reaches the
     middle and softens as it leaves. Each card's picture is its panel,
     painted once into a texture (paintPanel) and redrawn on resize. */
  function createLens() {
    const canvas = document.createElement("canvas");
    canvas.className = "work__lens";
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: true, alpha: true });
    if (!gl) return null;
    const VS = `#version 300 es
      in vec2 aPos;
      uniform vec2 uView;
      uniform vec4 uCard; // centre x, centre y, width, height (px, flat)
      uniform float uFlat, uWarp, uK, uShape;
      out vec2 vUv;
      out float vD;
      void main() {
        vec2 p = vec2(uCard.x + (aPos.x - 0.5) * uCard.z, uCard.y + (aPos.y - 0.5) * uCard.w);
        float half_ = uView.x * 0.5;
        float side = sign(p.x - half_);
        float d = abs(p.x - half_) / half_;
        // past the flat middle, the row turns away round a curve: what's
        // further out is squeezed closer together (smoothly, from a slope
        // of 1), so more of the next card shows, foreshortened
        // The squeeze is eased in over a short window (w), so not only the
        // slope but the bend itself starts from nothing: no visible crease
        // where the flat middle ends.
        float t = max(0.0, d - uFlat) / (1.0 - uFlat);
        float k = uK, w = 0.35;
        float lost = (t - (1.0 - exp(-k * t)) / k) * smoothstep(0.0, w, t);
        float dd = d - (1.0 - uFlat) * lost;
        p.x = half_ + side * dd * half_;
        // and it stretches taller as it turns: eased in, and easing out
        // towards a ceiling it never passes, so whatever lies past the
        // edge of the screen doesn't flare (smooth everywhere, no kink)
        float s = max(0.0, dd - uFlat) / (1.0 - uFlat);
        // uShape 0 (phones): eases in and levels off towards the edge.
        // uShape 1 (desktop): like the inside of a cylinder, flat at the
        // card's inner edge and curving out faster and faster towards the
        // screen's edge (kept within reason past it)
        float sc = min(s, 1.6);
        float grow = mix((1.0 - exp(-1.5 * s * s)) / (1.0 - exp(-1.5)), sc * sc, uShape);
        p.y = uCard.y + (p.y - uCard.y) * (1.0 + uWarp * grow);
        vUv = aPos;
        vD = dd;
        gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
      }`;
    const FS = `#version 300 es
      precision highp float;
      in vec2 vUv;
      in float vD;
      uniform sampler2D uTex;
      uniform vec2 uSize;     // the card, css px
      uniform float uDpr, uRadius, uMaxBlur, uBlurFrom, uFadeFrom, uFade, uAlpha;
      out vec4 outColor;
      void main() {
        float b = uMaxBlur * smoothstep(uBlurFrom, 0.98, vD); // blur, css px
        // sharp and blurred, always both, blended by b: no seam where the
        // blur begins
        vec4 sharp = texture(uTex, vUv);
        vec4 c = sharp;
        // (most of the screen is sharp: only blur where there is blur, so
        // each frame costs little and the glide stays smooth)
        if (b > 0.02) {
          float lod = log2(1.0 + b * uDpr * 0.6);
          vec2 r = vec2(b) / uSize;
          vec4 blurred = textureLod(uTex, vUv, lod) * 2.0;
          for (int i = 0; i < 12; i++) {
            float a = 6.2831853 * (float(i) + 0.5) / 12.0;
            float k = (i % 2 == 0) ? 1.0 : 0.55;
            blurred += textureLod(uTex, vUv + vec2(cos(a), sin(a)) * r * k, lod);
          }
          blurred /= 14.0;
          c = mix(sharp, blurred, smoothstep(0.0, 1.2, b));
        }
        // the card's rounded edge, softer as it blurs
        vec2 px = vUv * uSize;
        vec2 q = abs(px - uSize * 0.5) - (uSize * 0.5 - uRadius);
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
        float soft = max(0.6, b * 0.9);
        float mask = 1.0 - smoothstep(-soft, soft, sd);
        float fade = smoothstep(uFadeFrom, 1.0, vD) * uFade;
        float a = mask * (1.0 - fade) * uAlpha;
        outColor = vec4(c.rgb * a, a);
      }`;
    const sh = (type, src) => {
      const x = gl.createShader(type);
      gl.shaderSource(x, src);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
      return x;
    };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn("Project lens unavailable, using the flat gallery.", e);
      return null;
    }
    gl.useProgram(prog);
    // a strip of 64 columns, top and bottom
    const COLS = 96;
    const verts = new Float32Array((COLS + 1) * 4);
    for (let i = 0; i <= COLS; i++) verts.set([i / COLS, 0, i / COLS, 1], i * 4);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    for (const k of ["uView", "uCard", "uFlat", "uWarp", "uK", "uShape", "uTex", "uSize", "uDpr", "uRadius", "uMaxBlur", "uBlurFrom", "uFadeFrom", "uFade", "uAlpha"]) U[k] = gl.getUniformLocation(prog, k);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const tex = cards.map(() => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    const paper = document.createElement("canvas");
    let dpr = 1, lastP = 0;

    // each card's panel, painted at its on-screen size
    function paintTextures() {
      cards.forEach((li, j) => {
        const body = li.querySelector(".card3__body");
        const w = body.offsetWidth, h = body.offsetHeight;
        if (!w || !h) return;
        paper.width = Math.round(w * dpr);
        paper.height = Math.round(h * dpr);
        const ctx = paper.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        paintPanel(ctx, body, w, h);
        gl.bindTexture(gl.TEXTURE_2D, tex[j]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
    }

    function draw(p) {
      lastP = p;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p < -0.58) return; // cards are completely hidden while hero is dissolving

      const tc = p < 0 ? clamp01((p - (-0.58)) / 0.58) : 1.0;
      const cardEntranceAlpha = p < 0 ? smoothstep(0.0, 0.65, tc) : 1.0;
      const yLift = p < 0 ? (1 - tc) * (1 - tc) * 35 : 0;
      if (cardEntranceAlpha < 0.002) return;

      const step = CW + GAP;
      const flat = Math.min(0.9, (CW / 2 + GAP * 0.5) / (W / 2));
      gl.uniform2f(U.uView, W, H);
      gl.uniform1f(U.uFlat, flat);
      // phones: a gentler bend, so the cards at the sides don't look
      // stretched (less height at the edge, a softer turn)
      const small = phone.matches && !live;
      // desktop: the row curves round you like the inside of a cylinder.
      // The cards beside the one in focus are barely squeezed, so each runs
      // from its inner edge right off the side of the screen (no further
      // project peeks in), growing taller towards the edge (about 1.5x
      // there, its top and bottom curving out from the inner edge) and
      // softening and fading into the paper as they go
      gl.uniform1f(U.uWarp, small ? 0.1 : 0.5);
      gl.uniform1f(U.uK, small ? 0.32 : 0.15);
      gl.uniform1f(U.uShape, small ? 0 : 1);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uRadius, 14);
      gl.uniform1f(U.uMaxBlur, small ? 4 : 5);
      gl.uniform1f(U.uFade, small ? 0.35 : 0.18);
      // (desktop: clear for most of the side cards, softening with blur only
      // towards the screen's edge, and only a slight fade right at it)
      gl.uniform1f(U.uBlurFrom, small ? Math.min(0.9, flat + (1 - flat) * 0.45) : flat + (1 - flat) * 0.55);
      gl.uniform1f(U.uFadeFrom, small ? Math.min(0.95, flat + (1 - flat) * 0.6) : flat + (1 - flat) * 0.8);
      gl.uniform2f(U.uSize, CW, BODY);
      gl.uniform1i(U.uTex, 0);
      gl.activeTexture(gl.TEXTURE0);
      // the panel's centre: the card's centre, below its header line
      cards.forEach((li, j) => {
        const x = W / 2 + (j - p) * step;
        if (Math.abs(x - W / 2) > W * 2.2) return;
        const body = li.querySelector(".card3__body");
        const y = (ROWY !== null ? ROWY : CY - li.offsetHeight / 2 + body.offsetTop + BODY / 2) + yLift;
        gl.bindTexture(gl.TEXTURE_2D, tex[j]);
        gl.uniform4f(U.uCard, x, y, CW, BODY);
        const cardAlpha = (j === 0) ? cardEntranceAlpha : (p < 0 ? cardEntranceAlpha * smoothstep(0.15, 0.75, tc) : 1.0);
        gl.uniform1f(U.uAlpha, cardAlpha);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLS + 1) * 2);
      });
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      paintTextures();
      draw(lastP);
    }

    stage.insertBefore(canvas, row);
    // pictures (and fonts) that arrive later: paint them in
    const repaint = () => { if (lensOn || rowLens) { paintTextures(); draw(lastP); } };
    section.querySelectorAll(".card3__body img").forEach((img) => {
      if (!img.complete) img.addEventListener("load", repaint, { once: true });
    });
    if (document.fonts) document.fonts.ready.then(repaint);
    return { canvas, draw, resize };
  }

  // on the last project the section says so (data-end): the "Scroll down"
  // hint under the gallery shows (css/projects.css)
  const markEnd = (i) => section.toggleAttribute("data-end", i === n - 1);

  function setCurrent(i) {
    if (i === current) return;
    current = i;
    markEnd(i);
    if (counter) counter.textContent = String(i + 1).padStart(2, "0");
    cards.forEach((c, j) => {
      c.toggleAttribute("data-current", j === i);
      c.inert = j !== i;
    });
    abouts.forEach((a, j) => {
      a.toggleAttribute("data-current", j === i);
      a.setAttribute("aria-hidden", String(j !== i));
    });
    gotos.forEach((g, j) => (j === i ? g.setAttribute("aria-current", "true") : g.removeAttribute("aria-current")));
    steps.forEach((b) => { b.disabled = (b.dataset.step === "-1" && i <= 0) || (b.dataset.step === "1" && i >= n - 1); });
  }

  // the card in focus fills the room between the heading and the notes
  // (with a margin), no wider than half the screen
  const topEl = section.querySelector(".work__top");
  const sideEl = section.querySelector(".work__side");
  const heroEl = document.querySelector("[data-hero]");
  const introDist = () => Math.round(Math.min(innerHeight * 0.40, 340));
  const galleryDist = () => (n - 1) * 180;

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const above = topEl.offsetTop + topEl.offsetHeight;
    const below = sideEl ? sideEl.offsetTop : H - Math.max(36, H * 0.06);
    const head = 38; // the card's header line
    const room = Math.max(160, below - above - head - Math.max(48, H * 0.075));
    BODY = Math.min(room, (W * 0.5) / 1.6, H * 0.46);
    CW = BODY * 1.6;
    CY = (above + below) / 2;
    GAP = Math.max(36, CW * 0.1);
    section.style.setProperty("--card-w", `${CW.toFixed(1)}px`);
    section.style.setProperty("--intro-step", `${introDist()}px`);
    if (lensOn) lens.resize();
  }

  // Unified scroll coordinate mapping:
  // p in [-1.0, -0.58]: Hero smooth in-place dissolution (cards 100% hidden)
  // p in [-0.58,  0.0]: Cards entrance along cylindrical curve (hero 100% hidden)
  // p in [ 0.0, n - 1]: Standard gallery traversal
  function progress() {
    const r = section.getBoundingClientRect();
    const topScrolled = Math.max(0, -r.top);
    const I = introDist();
    const G = galleryDist();

    if (topScrolled <= I) {
      const rIntro = clamp01(topScrolled / I);
      if (rIntro <= 0.04) return -1.0;
      if (rIntro < 0.42) {
        const th = (rIntro - 0.04) / 0.38;
        const eh = th * th * (3 - 2 * th);
        return -1.0 + 0.42 * eh; // ranges -1.0 to -0.58
      }
      const tc = (rIntro - 0.42) / 0.58;
      const ec = tc * tc * (3 - 2 * tc);
      return -0.58 * (1 - ec); // ranges -0.58 to 0.00
    }

    const rGallery = clamp01((topScrolled - I) / G);
    return rowAt(rGallery * (n - 1));
  }

  function place(p = progress()) {
    if (!live) return;
    // 1. Transform Hero (Smooth in-place dissolution)
    if (heroEl) {
      const h = getHeroDissolution(p);
      const hst = heroEl.style;
      hst.setProperty("--hero-x", "0px");
      hst.setProperty("--hero-y", `${h.y.toFixed(1)}px`);
      hst.setProperty("--hero-z", "0px");
      hst.setProperty("--hero-ry", "0");
      hst.setProperty("--hero-rz", "0");
      hst.setProperty("--hero-s", h.s.toFixed(4));
      hst.setProperty("--hero-blur", h.blur.toFixed(2));
      hst.setProperty("--hero-o", h.o.toFixed(3));
      heroEl.classList.toggle("is-interactive", h.interactive);
      heroEl.inert = !h.interactive;
      heroEl.style.visibility = h.visible ? "visible" : "hidden";
    }

    // 2. Modulate Work UI (Heading & Side notes/nav) — overlaps smoothly with hero exit
    const tc = p < 0 ? clamp01((p + 0.72) / 0.72) : 1.0;
    const uiAlpha = p < -0.72 ? 0.0 : (p < 0 ? smoothstep(0.25, 0.92, tc) : 1.0);
    const cardEntranceAlpha = p < -0.72 ? 0.0 : (p < 0 ? smoothstep(0.0, 0.68, tc) : 1.0);
    section.style.setProperty("--work-ui-o", uiAlpha.toFixed(3));
    section.style.setProperty("--work-cards-o", cardEntranceAlpha.toFixed(3));
    section.toggleAttribute("data-gallery-active", p >= -0.05);

    // 3. Transform Project Cards
    const yLift = p < 0 && p >= -0.72 ? (1 - tc) * (1 - tc) * 28 : (p < -0.72 ? 28 : 0);

    cards.forEach((c, j) => {
      const o = optical(j - p);
      const alpha = p < -0.72 ? 0 : (j === 0 ? o.o * cardEntranceAlpha : (p < 0 ? o.o * cardEntranceAlpha * smoothstep(0.15, 0.78, tc) : o.o));
      const st = c.style;
      st.setProperty("--x", `${o.x.toFixed(1)}px`);
      st.setProperty("--y", `${(o.y + yLift).toFixed(1)}px`);
      st.setProperty("--s", o.s.toFixed(4));
      st.setProperty("--rz", o.rz.toFixed(3));
      st.setProperty("--blur", o.blur.toFixed(2));
      st.setProperty("--o", alpha.toFixed(3));
      st.setProperty("--f", o.f.toFixed(3));
      st.setProperty("--z", String(100 - Math.round(Math.abs(j - p) * 10)));
      c.style.visibility = alpha > 0.004 ? "visible" : "hidden";
    });

    if (lensOn) lens.draw(p);
    if (p >= -0.3) setCurrent(Math.max(0, Math.round(p)));
  }

  // Frame-rate independent 120Hz+ exponential glide toward target scroll progress
  let queued = false;
  let shown = null;
  let lastT = 0;
  function tick(now) {
    queued = false;
    if (!live) return;
    const target = progress();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (shown === null || easing) {
      shown = target;
    } else {
      const k = 1 - Math.exp(-dt * 16);
      shown += (target - shown) * k;
      if (Math.abs(target - shown) < 0.00015) shown = target;
    }
    place(shown);
    if (shown !== target) {
      queued = true;
      requestAnimationFrame(tick);
    }
  }
  const schedule = () => {
    if (!live || queued) return;
    queued = true;
    lastT = performance.now();
    requestAnimationFrame(tick);
  };

  // Editorial Expanding Index (mobile & compact):
  // All 5 rows start collapsed as a clean typographic index; tapping any row
  // expands its 16:10 preview, summary, and CTA in place (single-open).
  const row = section.querySelector(".work__cards");
  let openIdx = -1;

  cards.forEach((card, j) => {
    const head = card.querySelector(".card3__head");
    const body = card.querySelector(".card3__body");
    const summary = card.querySelector(".card3__summary");
    const cta = card.querySelector(".card3__cta");
    if (head) {
      head.dataset.index = String(j + 1).padStart(2, "0");
      const plus = document.createElement("span");
      plus.className = "card3__plus";
      plus.setAttribute("aria-hidden", "true");
      head.append(plus);
      head.addEventListener("click", () => {
        if (live) return;
        setRowOpen(openIdx === j ? -1 : j);
      });
      head.addEventListener("keydown", (e) => {
        if (live) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setRowOpen(openIdx === j ? -1 : j);
        }
      });
    }
    if (body && summary) {
      const drawer = document.createElement("div");
      drawer.className = "card3__drawer";
      const inner = document.createElement("div");
      inner.className = "card3__drawer-inner";
      body.before(drawer);
      inner.append(body, summary);
      drawer.append(inner);
    }
  });

  // Mobile reveal: stagger the 01-05 rows in when #work enters the viewport
  if ("IntersectionObserver" in window && !reduce.matches) {
    const rowIo = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      rowIo.disconnect();
      cards.forEach((c, j) => {
        c.style.setProperty("--row-i", String(j));
        c.classList.add("is-in");
      });
    }, { threshold: 0.12 });
    if (!live) {
      section.classList.add("is-reveal");
      rowIo.observe(row);
    }
  }

  function setRowOpen(i) {
    if (live) return;
    openIdx = i;
    current = i;
    markEnd(i >= 0 ? i : n - 1);
    cards.forEach((card, j) => {
      const isOpen = j === i;
      card.toggleAttribute("data-open", isOpen);
      card.toggleAttribute("data-current", isOpen);
      if (isOpen) {
        const img = card.querySelector(".card3__shot img");
        if (img) img.loading = "eager";
      }
      const head = card.querySelector(".card3__head");
      if (head) head.setAttribute("aria-expanded", String(isOpen));
      const cta = card.querySelector(".card3__cta");
      const inner = card.querySelector(".card3__drawer-inner");
      const body = card.querySelector(".card3__body");
      if (cta && inner && body) {
        if (cta.parentNode !== inner) inner.append(cta);
      }
    });
    abouts.forEach((a, j) => a.toggleAttribute("data-current", j === i));
  }

  // the lens on the swipe row: the canvas covers the row (plus room above
  // and below for the stretch at the sides) and the row's own scroll says
  // where the focal point is, so a swipe bends the cards exactly as the
  // page's scroll does on roomy screens
  let rowStep = 1, rowPad = 0;
  function measureRow() {
    const body = cards[0].querySelector(".card3__body");
    CW = body.offsetWidth;
    BODY = body.offsetHeight;
    rowStep = n > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : CW;
    GAP = rowStep - CW;
    W = row.clientWidth;
    rowPad = Math.round(BODY * 0.25);
    H = row.offsetHeight + rowPad * 2;
    const c = lens.canvas.style;
    c.top = `${row.offsetTop - rowPad}px`;
    c.left = `${row.offsetLeft}px`;
    c.width = `${W}px`;
    c.height = `${H}px`;
    lens.resize();
  }
  function rowP() {
    const rr = row.getBoundingClientRect();
    const b = cards[0].querySelector(".card3__body").getBoundingClientRect();
    ROWY = b.top - rr.top + rowPad + BODY / 2;
    return (W / 2 - (b.left - rr.left + CW / 2)) / rowStep;
  }
  let rowQueued = false;
  function drawRow() {
    rowQueued = false;
    if (!rowLens) return;
    const p = rowP();
    cards.forEach((c, j) => c.style.setProperty("--f", (1 - smoothstep(0, 0.6, Math.abs(j - p))).toFixed(3)));
    lens.draw(p);
  }
  const onRowLens = () => {
    if (!rowLens || rowQueued) return;
    rowQueued = true;
    requestAnimationFrame(drawRow);
  };
  row.addEventListener("scroll", onRowLens, { passive: true });

  // phones (with motion): the page's own scroll moves the row as well. The
  // section is tall and its stage sticks (.work-rowdrive, css/projects.css);
  // the scroll through it becomes the row's position, eased as on roomy
  // screens (rowAt), so it rests on each project. A sideways swipe still
  // moves the row and the page's scroll follows it, so the two always agree;
  // when the swipe settles, the page glides to the nearest project.
  let drive = false, touching = false, swiping = false, settleTimer = 0;
  const stepNow = () => (n > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1);
  // the block that sticks (heading to dots) and the screen's small height
  // (100svh, as the CSS uses it), measured
  let stageH = 0;
  const svh = document.createElement("div");
  svh.style.cssText = "position:absolute;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
  section.append(svh);
  function measureStage() {
    if (!drive) { section.style.removeProperty("--stage-h"); return; }
    const cs = getComputedStyle(stage);
    // (to the foot of the "Scroll down" hint under the dots, when there is one)
    const foot = section.querySelector(".work__hint") || row;
    const span = foot.getBoundingClientRect().bottom - topEl.getBoundingClientRect().top;
    const h = Math.ceil(span + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
    if (h === stageH) return;
    stageH = h;
    section.style.setProperty("--stage-h", `${stageH}px`);
    changed(); // the laptop's picture of this view, painted again
  }
  new ResizeObserver(() => { measureStage(); driveRow(); }).observe(topEl);
  // the ride: from the section reaching the top (where the hero lets go)
  // until the section's end meets the block's foot
  const driveTotal = () => Math.max(1, section.offsetHeight - svh.offsetHeight - Math.max(0, (stageH - svh.offsetHeight) / 2));
  function driveFrac() {
    const total = driveTotal();
    return total > 0 ? clamp01(-section.getBoundingClientRect().top / total) : 0;
  }
  // rowAt only ever rises, so it can be turned back by halving
  function fracFor(p) {
    let lo = 0, hi = n - 1;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (rowAt(mid) < p) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2 / (n - 1);
  }
  const scrollForFrac = (f) => section.getBoundingClientRect().top + scrollY + f * driveTotal();
  function driveRow() {
    if (!drive || swiping) return;
    const left = rowAt(driveFrac() * (n - 1)) * stepNow();
    if (Math.abs(row.scrollLeft - left) < 0.5) return;
    row.scrollLeft = left;
    // the row's own scroll event
    setRowOpen(Math.round(row.scrollLeft / Math.max(1, stepNow())));
    onRowLens();
  }
  addEventListener("scroll", driveRow, { passive: true });
  function settle() {
    if (touching) return;
    swiping = false;
    const i = Math.max(0, Math.min(n - 1, Math.round(row.scrollLeft / stepNow())));
    scrollToProject(i);
  }
  // a touch on the row is a swipe only once it moves more sideways than up
  // or down; a vertical drag over the cards is the page's own scroll, which
  // already drives the row, so it's left alone (no pause, no glide after)
  let t0 = null;
  row.addEventListener("touchstart", (e) => {
    if (!drive) return;
    const t = e.touches[0];
    t0 = { x: t.clientX, y: t.clientY };
    touching = true;
    clearTimeout(settleTimer);
  }, { passive: true });
  row.addEventListener("touchmove", (e) => {
    if (!drive || !t0 || swiping) return;
    const t = e.touches[0];
    const dx = Math.abs(t.clientX - t0.x), dy = Math.abs(t.clientY - t0.y);
    if (dx > 8 && dx > dy) swiping = true;
    else if (dy > 8) t0 = null; // vertical: not a swipe, for the rest of this touch
  }, { passive: true });
  const lift = () => {
    if (!touching) return;
    touching = false;
    t0 = null;
    clearTimeout(settleTimer);
    if (swiping) settleTimer = setTimeout(settle, 160);
  };
  row.addEventListener("touchend", lift, { passive: true });
  row.addEventListener("touchcancel", lift, { passive: true });
  row.addEventListener("scroll", () => {
    if (!drive || !swiping) return;
    const y = scrollForFrac(fracFor(row.scrollLeft / stepNow()));
    if (Math.abs(scrollY - y) >= 0.5) scrollTo({ top: y, behavior: "instant" });
    if (!touching) {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 160);
    }
  }, { passive: true });

  /* ---------- one project at a time ----------
     The scroll is the browser's own (smooth, with its momentum). Only when
     it comes to rest part-way between two projects does the page ease the
     rest of the way, gently (easeInOut, soft at both ends), on to the next
     project in the direction you were going once you're a quarter of the
     way there, otherwise back. Any new scroll, swipe, key or touch stops
     the ease at once, so it never fights you. The hero above and About
     below are never touched. */
  const settleEase = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
  let easing = false, easeRaf = 0, lastY = scrollY, lastDirY = 0, fingers = 0, idleTimer = 0;
  // where the row is in project steps (may run past 0 above the first, or
  // past n - 1 below the last)
  function rawNow() {
    if (live) {
      return progress();
    }
    if (drive) {
      const total = driveTotal();
      return total > 0 ? (-section.getBoundingClientRect().top / total) * (n - 1) : 0;
    }
    return null;
  }
  // the scroll (from the section's top) that shows project i in place
  function offsetFor(i) {
    if (i < 0) return 0;
    if (drive) return (i / (n - 1)) * driveTotal();
    const I = introDist();
    return I + (i / (n - 1)) * galleryDist();
  }
  const settling = () => (live || drive) && !reduce.matches && n > 1;
  function stopEase() {
    if (!easing) return;
    cancelAnimationFrame(easeRaf);
    easing = false;
  }
  function easeTo(y) {
    stopEase();
    const y0 = scrollY, d = y - y0;
    if (Math.abs(d) < 1) return;
    if (reduce.matches) { scrollTo({ top: y, behavior: "instant" }); return; }
    // responsive slide-to-slide glide: 480ms short settle up to 820ms full jump
    const dur = Math.min(820, 480 + Math.abs(d) * 0.65);
    const t0 = performance.now();
    easing = true;
    const frame = (now) => {
      if (!easing) return;
      const t = Math.min(1, (now - t0) / dur);
      scrollTo({ top: y0 + d * settleEase(t), behavior: "instant" });
      // the row follows this very frame (not only on the scroll event)
      if (live) { shown = progress(); place(shown); }
      else if (drive) driveRow();
      if (t < 1) easeRaf = requestAnimationFrame(frame);
      else { easing = false; lastY = scrollY; }
    };
    easeRaf = requestAnimationFrame(frame);
  }
  // the page's scroll to project i, eased
  function scrollToProject(i) {
    i = Math.max(-1, Math.min(n - 1, i));
    const workTop = section.getBoundingClientRect().top + scrollY;
    easeTo(i < 0 ? 0 : workTop + (live || drive ? offsetFor(i) : 0));
  }
  // at rest between two projects: ease on (or back)
  function settleRow() {
    if (!settling() || easing || fingers > 0 || touching || swiping) return;
    if (document.querySelector("dialog[open]")) return;
    const raw = rawNow();
    if (raw === null || raw <= 0.003 || raw >= n - 1.003) return; // the hero and about are never touched
    const lo = Math.floor(raw), f = raw - lo;
    if (f < 0.003 || f > 0.997) return; // already on one
    const to = lastDirY > 0 ? (f > 0.25 ? lo + 1 : lo) : lastDirY < 0 ? (f < 0.75 ? lo : lo + 1) : Math.round(raw);
    scrollToProject(to);
  }
  const queueSettle = (wait) => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(settleRow, wait);
  };
  addEventListener("scroll", () => {
    if (easing) return; // its own steps
    const y = scrollY;
    if (y !== lastY) lastDirY = Math.sign(y - lastY);
    lastY = y;
    // (a pause in the scroll; scrollend, where there is one, says it sooner)
    queueSettle(hasScrollEnd ? 260 : 140);
  }, { passive: true });
  const hasScrollEnd = "onscrollend" in window;
  if (hasScrollEnd) addEventListener("scrollend", () => { if (!easing) queueSettle(30); });
  // anything you do stops the ease
  addEventListener("wheel", stopEase, { passive: true });
  addEventListener("keydown", stopEase);
  addEventListener("mousedown", stopEase);
  addEventListener("touchstart", (e) => { fingers = e.touches.length; stopEase(); clearTimeout(idleTimer); }, { passive: true });
  const liftAll = (e) => { fingers = e.touches.length; if (!fingers) queueSettle(200); };
  addEventListener("touchend", liftAll, { passive: true });
  addEventListener("touchcancel", liftAll, { passive: true });

  // while the gallery fills the screen (html.work-pinned), the header's
  // stacked blur rests: there's only paper behind it there, and blurring a
  // picture that changes every frame is costly (css/projects.css)
  function markPinned() {
    const r = section.getBoundingClientRect();
    const on = (live || drive) && r.top <= 1 && r.bottom >= innerHeight - 1;
    if (on !== root.classList.contains("work-pinned")) root.classList.toggle("work-pinned", on);
  }
  addEventListener("scroll", markPinned, { passive: true });

  // A mouse wheel's single click (a lone, large step; a trackpad sends a
  // stream of small ones) moves exactly one project, glided by the browser:
  // with the room each project has, one click on its own wouldn't reach
  // the next one's snap. Up from the first and down from the last, the
  // page scrolls on as usual.
  let lastWheel = 0;
  addEventListener("wheel", (e) => {
    const now = performance.now();
    const gap = now - lastWheel;
    lastWheel = now;
    if (!live || e.ctrlKey || (side && now - sideT < 180)) return; // mid sideways swipe
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const notch = e.deltaMode === 1 || Math.abs(e.deltaY) >= 60;
    if (!notch || gap < 200) return;
    const r = section.getBoundingClientRect();
    if (r.top > 1 || r.bottom < innerHeight - 1) return; // not pinned
    const raw = rawNow();
    if (raw === null) return;
    if (raw < -0.05) {
      const to = Math.sign(e.deltaY) > 0 ? 0 : -1;
      e.preventDefault();
      scrollToProject(to);
      return;
    }
    const here = Math.max(0, Math.min(n - 1, Math.round(raw)));
    const to = here + Math.sign(e.deltaY);
    if (to < -1 || to > n - 1) return;
    e.preventDefault();
    scrollToProject(to);
  }, { passive: false });

  // A sideways swipe on a trackpad moves the row exactly as an up-down
  // scroll does: the page scrolls by the same amount, at once, with the
  // trackpad's own momentum, and when it stops between two projects the
  // same soft settle eases it onto one (settleRow). It stays within the
  // projects, and while the gallery fills the screen a sideways swipe never
  // reaches the browser, so it can't trigger Back / Forward.
  let side = false, sideT = 0;
  addEventListener("wheel", (e) => {
    if (!live || e.ctrlKey) return;
    const now = performance.now();
    if (now - sideT > 180) side = false;
    const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!sideways && !side) return;
    const r = section.getBoundingClientRect();
    if (r.top > 1 || r.bottom < innerHeight - 1) return; // not pinned
    e.preventDefault();
    side = true;
    sideT = now;
    const dx = e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerWidth : 1);
    if (!dx) return;
    const base = section.getBoundingClientRect().top + scrollY;
    const lo = Math.min(scrollY, base + offsetFor(0)), hi = Math.max(scrollY, base + offsetFor(n - 1));
    const y = Math.max(lo, Math.min(hi, scrollY + dx));
    if (y !== scrollY) scrollTo({ top: y, behavior: "instant" });
  }, { passive: false });

  function setMode() {
    live = !reduce.matches && roomy.matches;
    if (heroEl && live && heroEl.parentNode !== stage) stage.prepend(heroEl);
    if (heroEl && !live && heroEl.parentNode === stage) {
      section.before(heroEl);
      heroEl.removeAttribute("style");
      heroEl.classList.add("is-interactive");
      heroEl.inert = false;
    }
    root.classList.toggle("work-live", live);
    root.classList.toggle("work-row", !live);
    root.classList.remove("work-stack", "work-rowlens", "work-rowdrive");
    cards.forEach((c) => {
      for (const k of ["--x", "--y", "--s", "--rz", "--blur", "--o", "--f", "--z", "--stack-i"]) c.style.removeProperty(k);
      c.style.removeProperty("visibility");
      c.removeAttribute("data-current");
      c.removeAttribute("data-open");
      c.inert = false;
      const head = c.querySelector(".card3__head");
      if (head) {
        if (live) {
          head.removeAttribute("role");
          head.removeAttribute("tabindex");
          head.removeAttribute("aria-expanded");
        } else {
          head.setAttribute("role", "button");
          head.setAttribute("tabindex", "0");
          head.setAttribute("aria-expanded", "false");
        }
      }
    });
    abouts.forEach((a) => {
      a.removeAttribute("data-current");
      a.removeAttribute("aria-hidden");
    });
    current = -1;
    // the lens: only where WebGL 2 works on roomy desktop screens
    if (live && !reduce.matches && !lens && picturesReadable()) lens = createLens();
    lensOn = live && !!lens;
    rowLens = false;
    ROWY = null;
    drive = false;
    if (lens) for (const k of ["top", "left", "width", "height"]) lens.canvas.style.removeProperty(k);
    root.classList.toggle("work-lens", lensOn);
    section.style.setProperty("--n", String(n));
    if (!live) {
      section.style.removeProperty("--card-w");
      section.style.removeProperty("--intro-step");
      section.style.removeProperty("--work-ui-o");
      section.style.removeProperty("--work-cards-o");
      section.removeAttribute("data-over-hero");
      section.removeAttribute("data-gallery-active");
    }
    measureStage();
    if (live) {
      cards.forEach((c) => {
        const cta = c.querySelector(".card3__cta");
        const body = c.querySelector(".card3__body");
        if (cta && body && cta.parentNode !== body) body.append(cta);
      });
      row.style.removeProperty("transform");
      row.style.removeProperty("transition");
      measure();
      shown = progress();
      place(shown);
    } else {
      setRowOpen(0);
    }
    markPinned();
    changed();
  }

  // the index and the arrows: go to a project (scroll to where it's in
  // focus; on mobile Editorial Expanding Index, open it)
  function goTo(i) {
    i = Math.max(-1, Math.min(n - 1, i));
    if (live || drive) { scrollToProject(i); return; }
    if (i < 0) { scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" }); return; }
    setRowOpen(i);
  }
  const onGoto = (e) => goTo(Number(e.currentTarget.dataset.goto));
  gotos.forEach((g) => g.addEventListener("click", onGoto));
  // where the row is right now, from the scroll itself (not the last frame)
  const here = () => (live ? Math.round(progress()) : Math.max(0, current));
  const onStep = (e) => goTo(here() + Number(e.currentTarget.dataset.step));
  steps.forEach((b) => b.addEventListener("click", onStep));
  // with the keyboard on the gallery, ← → move between projects
  section.addEventListener("keydown", (e) => {
    if (!live || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    if (e.target.closest("input, textarea")) return;
    e.preventDefault();
    const pNow = here();
    if (e.key === "ArrowLeft" && pNow <= 0) {
      goTo(-1);
      return;
    }
    goTo(pNow + (e.key === "ArrowRight" ? 1 : -1));
  });

  // Nav links: smooth traversal to Work and Top
  document.querySelectorAll('a[href="#work"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      scrollToProject(0);
      history.replaceState(null, "", "#work");
    });
  });
  document.querySelectorAll('a[href="#top"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      scrollToProject(-1);
      history.replaceState(null, "", "#top");
    });
  });

  // Mobile-only (<= 768px): 4:5 portrait frames rise with alternating tilt, straighten, and settle
  const mobileMq = matchMedia("(max-width: 768px)");
  const reduceMq = matchMedia("(prefers-reduced-motion: reduce)");
  const mobileCards = Array.from(document.querySelectorAll(".work__cards .card3"));
  mobileCards.forEach((c, idx) => c.style.setProperty("--m-idx", String(idx)));

  function syncMobileCards() {
    if (!mobileMq.matches || reduceMq.matches) {
      mobileCards.forEach((c) => {
        c.style.removeProperty("--m-y");
        c.style.removeProperty("--m-rot");
        c.style.removeProperty("--m-scale");
      });
      return;
    }
    const vh = window.innerHeight || 800;
    mobileCards.forEach((c, idx) => {
      const top = c.getBoundingClientRect().top;
      const settleY = 68 + idx * 10;
      const p = Math.max(0, Math.min(1, (top - settleY) / Math.max(1, vh * 0.55)));
      const dir = idx % 2 === 0 ? -1 : 1;
      c.style.setProperty("--m-y", `${(p * 26).toFixed(1)}px`);
      c.style.setProperty("--m-rot", `${(p * dir * 2.4).toFixed(2)}deg`);
      c.style.setProperty("--m-scale", (1 - p * 0.03).toFixed(3));
    });
  }
  addEventListener("scroll", syncMobileCards, { passive: true });
  addEventListener("resize", syncMobileCards, { passive: true });
  mobileMq.addEventListener("change", syncMobileCards);
  reduceMq.addEventListener("change", syncMobileCards);
  syncMobileCards();


  /* ---------- the carousel's opening view, painted for the laptop ----------
   The hero's 3D laptop shows the carousel before the real one fades in
   over it (js/hero.js). paintWork(canvas, rect) draws what the carousel
   looks like at its start, where rect is the part of the viewport the
   laptop screen covers once the camera arrives. Cards are drawn from their
   layout (offsets, which ignore transforms) and the start pose; text from
   its own fonts and positions. */
  const metrics = new Map();
  function fontOf(ctx, cs) {
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    let m = metrics.get(font);
    if (!m) {
      ctx.font = font;
      const t = ctx.measureText("Hg");
      m = { asc: t.fontBoundingBoxAscent, desc: t.fontBoundingBoxDescent };
      metrics.set(font, m);
    }
    ctx.font = font;
    ctx.fillStyle = cs.color;
    if ("letterSpacing" in ctx) ctx.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
    return m;
  }
  const baselineIn = (box, m) => box.y + (box.h - (m.asc + m.desc)) / 2 + m.asc;
  // WebGL refuses images read from local files (but not ones written into
  // the page itself, as in the single-file copy)
  const canUseImages = (img) => location.protocol !== "file:" || img.src.startsWith("data:");
  const range = document.createRange();

  // every word inside el, at its place relative to origin (+dy)
  function paintText(ctx, el, origin, dy = 0, skip = () => false) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const host = node.parentElement;
      if (skip(host)) continue;
      const cs = getComputedStyle(host);
      const m = fontOf(ctx, cs);
      const upper = cs.textTransform === "uppercase";
      const re = /\S+/g;
      let w;
      while ((w = re.exec(node.data))) {
        range.setStart(node, w.index);
        range.setEnd(node, w.index + w[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const box = { x: r.left - origin.left, y: r.top - origin.top + dy, h: r.height };
        ctx.fillText(upper ? w[0].toUpperCase() : w[0], box.x, baselineIn(box, m));
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function cover(ctx, img, x, y, w, h) {
    if (!img || !canUseImages(img) || !img.complete || !img.naturalWidth) return;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  // the way in's arrow (an inline Phosphor icon, 256 x 256), drawn where it
  // sits in el's own untransformed box (el at its offsetLeft/Top), in the
  // current fill colour. Its place is read from the screen and scaled back,
  // so a card's tilt or size doesn't move it.
  const iconPaths = new Map();
  const iconPath = (d) => { if (!iconPaths.has(d)) iconPaths.set(d, new Path2D(d)); return iconPaths.get(d); };
  function paintIconIn(ctx, el) {
    const icon = el.querySelector("svg");
    if (!icon) return;
    const er = el.getBoundingClientRect(), ir = icon.getBoundingClientRect();
    if (!er.width || !ir.width) return;
    const k = el.offsetWidth / er.width;
    const size = ir.width * k;
    ctx.save();
    ctx.translate(el.offsetLeft + (ir.left - er.left) * k, el.offsetTop + (ir.top - er.top) * k);
    ctx.scale(size / 256, size / 256);
    icon.querySelectorAll("path").forEach((p) => ctx.fill(iconPath(p.getAttribute("d"))));
    ctx.restore();
  }
  // a card's own contents, in its untransformed box: the header line,
  // then the panel with its screen (and its way in, when it's in focus)
  function paintCard(ctx, li, withCta = true, withPanel = true) {
    const head = li.querySelector(".card3__head");
    if (head) {
      for (const span of head.children) {
        const scs = getComputedStyle(span);
        const m = fontOf(ctx, scs);
        const text = scs.textTransform === "uppercase" ? span.textContent.toUpperCase() : span.textContent;
        ctx.fillText(text, head.offsetLeft + span.offsetLeft, baselineIn({ y: head.offsetTop + span.offsetTop, h: span.offsetHeight }, m));
      }
    }
    const body = li.querySelector(".card3__body");
    const bx = body.offsetLeft, by = body.offsetTop;
    const w = body.offsetWidth, h = body.offsetHeight;
    const cs = getComputedStyle(body);
    ctx.save();
    ctx.translate(bx, by);
    if (!withPanel) {
      const cta = withCta && body.querySelector(".card3__cta");
      if (cta) {
        const ccs = getComputedStyle(cta);
        ctx.fillStyle = ccs.backgroundColor;
        roundRect(ctx, cta.offsetLeft, cta.offsetTop, cta.offsetWidth, cta.offsetHeight, cta.offsetHeight / 2);
        ctx.fill();
        const m = fontOf(ctx, ccs);
        ctx.fillText(cta.textContent.trim(), cta.offsetLeft + parseFloat(ccs.paddingLeft), baselineIn({ y: cta.offsetTop, h: cta.offsetHeight }, m));
        paintIconIn(ctx, cta);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.shadowColor = "rgba(60, 40, 28, 0.3)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 30;
    ctx.fillStyle = cs.backgroundColor;
    roundRect(ctx, 0, 0, w, h, 14);
    ctx.fill();
    ctx.restore();
    roundRect(ctx, 0, 0, w, h, 14);
    ctx.clip();
    const shot = body.querySelector(".card3__shot");
    if (shot) cover(ctx, shot.querySelector("img"), 0, 0, w, h);
    paintSeal(ctx, body, (c) => shot && cover(c, shot.querySelector("img"), 0, 0, w, h));
    // SpatialLite's lettering
    const type = body.querySelector(".card3__type");
    if (type) {
      for (const span of type.children) {
        const m = fontOf(ctx, getComputedStyle(span));
        ctx.fillText(span.textContent, type.offsetLeft + span.offsetLeft, baselineIn({ y: type.offsetTop + span.offsetTop, h: span.offsetHeight }, m));
      }
    }
    const cta = withCta && body.querySelector(".card3__cta");
    if (cta) {
      const ccs = getComputedStyle(cta);
      ctx.fillStyle = ccs.backgroundColor;
      roundRect(ctx, cta.offsetLeft, cta.offsetTop, cta.offsetWidth, cta.offsetHeight, cta.offsetHeight / 2);
      ctx.fill();
      const m = fontOf(ctx, ccs);
      ctx.fillText(cta.textContent.trim(), cta.offsetLeft + parseFloat(ccs.paddingLeft), baselineIn({ y: cta.offsetTop, h: cta.offsetHeight }, m));
      paintIconIn(ctx, cta);
    }
    ctx.restore();
  }

  // a card's panel alone, in its own box (0,0 .. w,h): its colour, its
  // screen, SpatialLite's lettering and note, Spatial Key's glass. For the
  // lens's textures; the header line and the way in stay in the page.
  function paintPanel(ctx, body, w, h) {
    const cs = getComputedStyle(body);
    ctx.fillStyle = cs.getPropertyValue("--panel").trim() || cs.backgroundColor;
    ctx.fillRect(0, 0, w, h);
    const shot = body.querySelector(".card3__shot");
    if (shot) {
      const img = shot.querySelector("img");
      if (img && img.complete && img.naturalWidth) {
        // object-position: top, as on the page
        const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
        ctx.drawImage(img, (w - iw) / 2, 0, iw, ih);
      }
    }
    const type = body.querySelector(".card3__type");
    if (type) {
      for (const span of type.children) {
        const m = fontOf(ctx, getComputedStyle(span));
        ctx.fillText(span.textContent, type.offsetLeft + span.offsetLeft, baselineIn({ y: type.offsetTop + span.offsetTop, h: span.offsetHeight }, m));
      }
    }
    const note = body.querySelector(".card3__note");
    if (note) paintText(ctx, note, (() => { const r = body.getBoundingClientRect(); return { left: r.left, top: r.top }; })());
    paintSeal(ctx, body, (c) => {
      const img = shot && shot.querySelector("img");
      if (!img || !img.complete || !img.naturalWidth) return;
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      c.drawImage(img, (w - img.naturalWidth * k) / 2, 0, img.naturalWidth * k, img.naturalHeight * k);
    });
  }

  // Spatial Key's pane of frosted glass (.card3__seal), as css/projects.css
  // draws it. The blur: the screen drawn very small, then doubled in size
  // step by step back up to the pane (every browser can do that; not every
  // canvas has filters, and one big step leaves blocks). drawShot(c) draws
  // the screen in the panel's own box.
  // Phosphor lock-simple (Fill), as on the card (256 x 256)
  const LOCK = new Path2D("M80,80V56a48,48,0,0,1,96,0V80H160V56a32,32,0,0,0-64,0V80ZM48,80H208a16,16,0,0,1,16,16V208a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V96A16,16,0,0,1,48,80Z");
  function paintSeal(ctx, body, drawShot) {
    const seal = body.querySelector(".card3__seal");
    if (!seal) return;
    const w = body.offsetWidth, h = body.offsetHeight;
    const x = seal.offsetLeft, y = seal.offsetTop, sw = seal.offsetWidth, sh = seal.offsetHeight;
    let pic = document.createElement("canvas");
    const k = 1 / Math.max(12, w / 36);
    pic.width = Math.max(1, Math.round(w * k));
    pic.height = Math.max(1, Math.round(h * k));
    const sctx = pic.getContext("2d");
    sctx.scale(pic.width / w, pic.height / h);
    drawShot(sctx);
    while (pic.width * 2 < w) {
      const up = document.createElement("canvas");
      up.width = pic.width * 2;
      up.height = pic.height * 2;
      const uctx = up.getContext("2d");
      uctx.imageSmoothingQuality = "high";
      uctx.drawImage(pic, 0, 0, up.width, up.height);
      pic = up;
    }
    // edge to edge, no outline (as .card3__seal)
    ctx.save();
    roundRect(ctx, x, y, sw, sh, 14);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(pic, 0, 0, w, h);
    ctx.fillStyle = "rgba(36, 34, 31, 0.34)";
    ctx.fillRect(x, y, sw, sh);
    ctx.restore();
    ctx.lineWidth = 1;
    // the lock in its ring
    const lock = seal.querySelector(".card3__lock");
    if (lock) {
      const d = lock.offsetWidth, cx = x + lock.offsetLeft + d / 2, cy = y + lock.offsetTop + d / 2;
      ctx.fillStyle = "rgba(243, 239, 231, 0.14)";
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2 - 0.5, 0, Math.PI * 2);
      ctx.stroke();
      const s = (d * 0.38) / 256; // the icon: 38% of the ring, from its 256 x 256 box
      ctx.save();
      ctx.translate(cx - 128 * s, cy - 128 * s);
      ctx.scale(s, s);
      ctx.fillStyle = "#F3EFE7";
      ctx.fill(LOCK);
      ctx.restore();
    }
    // the line, centred under it
    const ask = seal.querySelector(".card3__ask");
    if (ask) {
      const m = fontOf(ctx, getComputedStyle(ask));
      ctx.textAlign = "center";
      ctx.fillText(ask.textContent, x + ask.offsetLeft + ask.offsetWidth / 2, baselineIn({ y: y + ask.offsetTop, h: ask.offsetHeight }, m));
      ctx.textAlign = "start";
    }
  }

  // where a card's corners land in the stage: transform-origin is its
  // centre; the row (.work__cards, filling the stage) adds the perspective
  function cornersOf(li, w, h) {
    const rowEl = li.parentElement;
    const rcs = getComputedStyle(rowEl);
    const d = parseFloat(rcs.perspective) || 0;
    const [pox, poy] = rcs.perspectiveOrigin.split(" ").map(parseFloat);
    const own = new DOMMatrix(getComputedStyle(li).transform);
    let m = new DOMMatrix().translate(li.offsetLeft + w / 2, li.offsetTop + h / 2).multiply(own).translate(-w / 2, -h / 2);
    if (d) {
      const persp = new DOMMatrix();
      persp.m34 = -1 / d;
      m = new DOMMatrix().translate(pox, poy).multiply(persp).translate(-pox, -poy).multiply(m);
    }
    return [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => {
      const p = m.transformPoint(new DOMPoint(x, y, 0, 1));
      return { x: p.x / p.w, y: p.y / p.w };
    });
  }

  function paintWork(canvas, rect) {
    const ctx = canvas.getContext("2d");
    const sx = canvas.width / rect.w, sy = canvas.height / rect.h;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // stage coordinates (the viewport) -> canvas
    ctx.setTransform(sx, 0, 0, sy, -rect.x * sx, -rect.y * sy);
    ctx.fillStyle = "#ECEAE4"; // the stage's own paper
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    // where the stage will sit on the screen when it shows: its own top
    // (0, or on phones the block centred on the screen, css/projects.css)
    const stageBox = stage.getBoundingClientRect();
    const stageTop = parseFloat(getComputedStyle(stage).top) || 0;
    const origin = { left: stageBox.left, top: stageBox.top - stageTop };

    // the cards at their opening view while painting (wherever the row is
    // now), so the lens and the words painted over it always agree; then
    // back to where the scroll has them
    if (live) place(0);
    if (live && lensOn) {
      // the lens at the start, exactly as it draws, then the first card's
      // header line and its way in on top
      lens.draw(0);
      if (lens.canvas.width && lens.canvas.height) ctx.drawImage(lens.canvas, 0, 0, W, H);
      // the header line and the way in, from where they are on screen
      const li = cards[0];
      paintText(ctx, li.querySelector(".card3__head"), origin);
      const cta = li.querySelector(".card3__cta");
      if (cta) {
        const r = cta.getBoundingClientRect();
        const ccs = getComputedStyle(cta);
        ctx.fillStyle = ccs.backgroundColor;
        roundRect(ctx, r.left - origin.left, r.top - origin.top, r.width, r.height, r.height / 2);
        ctx.fill();
        paintText(ctx, cta, origin);
        const icon = cta.querySelector("svg");
        if (icon) {
          const ir = icon.getBoundingClientRect();
          ctx.save();
          ctx.translate(ir.left - origin.left, ir.top - origin.top);
          ctx.scale(ir.width / 256, ir.height / 256);
          icon.querySelectorAll("path").forEach((p) => ctx.fill(iconPath(p.getAttribute("d"))));
          ctx.restore();
        }
      }
    }
    if (live) {
      // the cards at the start: the first in focus, the next soft and smaller
      for (const j of lensOn ? [] : [1, 0]) {
        const li = cards[j];
        const o = optical(j);
        ctx.save();
        ctx.globalAlpha = o.o;
        if (o.blur > 0.05) ctx.filter = `blur(${o.blur.toFixed(1)}px)`;
        // the card as the browser places it (its 2D transform), drawn from
        // its four corners
        const cw = li.offsetWidth, chh = li.offsetHeight;
        const c = cornersOf(li, cw, chh);
        const ax = ((c[1].x - c[0].x) + (c[2].x - c[3].x)) / 2 / cw;
        const ay = ((c[1].y - c[0].y) + (c[2].y - c[3].y)) / 2 / cw;
        const bx = ((c[3].x - c[0].x) + (c[2].x - c[1].x)) / 2 / chh;
        const by = ((c[3].y - c[0].y) + (c[2].y - c[1].y)) / 2 / chh;
        const mx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4, my = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
        ctx.transform(ax, ay, bx, by, mx - (ax * cw + bx * chh) / 2, my - (ay * cw + by * chh) / 2);
        paintCard(ctx, li, o.f > 0.9);
        ctx.restore();
      }
      // the heading
      paintText(ctx, section.querySelector(".work__top"), origin);
      // the index, with the first one current, and the arrows
      gotos.forEach((g, j) => {
        const r = g.getBoundingClientRect();
        const bx = r.left - origin.left, by = r.top - origin.top;
        if (j === 0) {
          ctx.fillStyle = "rgba(216, 200, 180, 0.45)";
          roundRect(ctx, bx, by, r.width, r.height, r.height / 2);
          ctx.fill();
        }
        ctx.fillStyle = j === 0 ? "#24221F" : "rgba(36, 34, 31, 0.5)";
        const gcs = getComputedStyle(g);
        const m = fontOf(ctx, gcs);
        ctx.fillStyle = j === 0 ? "#24221F" : "rgba(36, 34, 31, 0.5)";
        ctx.fillText(g.textContent.trim(), bx + parseFloat(gcs.paddingLeft), baselineIn({ y: by, h: r.height }, m));
      });
      steps.forEach((b) => {
        const r = b.getBoundingClientRect();
        ctx.save();
        ctx.globalAlpha = b.disabled ? 0.3 : 1;
        ctx.strokeStyle = "rgba(36, 34, 31, 0.12)";
        ctx.beginPath();
        ctx.arc(r.left - origin.left + r.width / 2, r.top - origin.top + r.height / 2, r.width / 2 - 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = b.disabled ? 0.3 : 1;
        paintText(ctx, b, origin);
        ctx.restore();
      });
      // the first project's notes (undo the offset of a hidden note)
      const a0 = abouts[0];
      if (a0) {
      const t = getComputedStyle(a0).translate.split(" ");
      const dy = a0.hasAttribute("data-current") ? 0 : -(parseFloat(t[1] || t[0]) || 0);
      paintText(ctx, a0, origin, dy);
      }
    } else {
      // phones: the swipe row at its start, exactly as its stage lays it
      // out, so the real one can fade in over it (css/projects.css)
      const row = section.querySelector(".work__cards");
      if (rowLens) {
        // the lens over the row, as it draws now, then the first card's
        // header line and way in on top
        drawRow();
        const c = lens.canvas.getBoundingClientRect();
        // (not yet sized, e.g. mid-resize: skip it, the next paint has it)
        if (lens.canvas.width && lens.canvas.height) ctx.drawImage(lens.canvas, c.left - origin.left, c.top - origin.top, c.width, c.height);
        const r = cards[0].getBoundingClientRect();
        ctx.save();
        ctx.translate(r.left - origin.left, r.top - origin.top);
        paintCard(ctx, cards[0], true, false);
        ctx.restore();
      }
      // (paintCard draws the header and panel at their offsets inside the
      // card, so it starts from the card's own corner)
      for (const li of rowLens ? [] : cards) {
        const r = li.getBoundingClientRect();
        ctx.save();
        ctx.translate(r.left - origin.left, r.top - origin.top);
        paintCard(ctx, li);
        ctx.restore();
      }
      paintText(ctx, section.querySelector(".work__top"), origin);
      const a0 = abouts[0];
      if (a0) paintText(ctx, a0, origin, a0.offsetTop - (abouts.find((a) => a.hasAttribute("data-current")) || a0).offsetTop);
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.filter = "none";
    if (live) { shown = rowAt(progress()); place(shown); }
  }
  window.paintWork = paintWork;
  const changed = () => document.dispatchEvent(new Event("work:changed"));
  section.querySelectorAll("img").forEach((img) => !img.complete && img.addEventListener("load", changed, { once: true }));

  const onResize = () => {
    measureStage();
    if (rowLens) { measureRow(); drawRow(); }
    if (live) { measure(); schedule(); }
    // the hero's laptop shows a painted copy of this: paint it again
    changed();
  };
  if (document.fonts) document.fonts.ready.then(changed);
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", onResize);
  reduce.addEventListener("change", setMode);
  roomy.addEventListener("change", setMode);
  phone.addEventListener("change", setMode);

  setMode();
  loadDiskPictures();
})();
