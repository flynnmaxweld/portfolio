/**
 * Hero Motion Poetics — Light-as-Material WebGL Shader (js/hero-poetics.js)
 * Renders an organic, slow-drifting terracotta & sunlit-sand atmospheric field
 * at native 120Hz+ with zero banding and automatic off-screen pause.
 */
(() => {
  const hero = document.querySelector("[data-hero]");
  const canvas = document.querySelector("[data-hero-poetics]");
  if (!hero || !canvas) return;

  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // Check rendering capabilities BEFORE compiling the expensive shader
  const dbg = gl ? gl.getExtension("WEBGL_debug_renderer_info") : null;
  const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const isSoftware = /swiftshader|llvmpipe|software|microsoft basic render/i.test(renderer);

  if (!gl || reduce.matches || isSoftware) {
    canvas.style.opacity = "0";
    return;
  }

  const vertSrc = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const fragSrc = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uRes;
    uniform float uTime;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = rot * p * 2.02 + vec2(17.1, 31.7);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float aspect = uRes.x / max(1.0, uRes.y);
      vec2 uv = vUv;
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

      // Slow organic atmospheric drift
      float t = uTime * 0.14;
      float q = fbm(p * 1.35 + vec2(t * 0.6, -t * 0.4));
      float r = fbm(p * 1.85 + vec2(q * 1.4 - t * 0.35, t * 0.5));

      // Palette anchored to portfolio's mineral limestone, warm stone, and burnt sienna
      vec3 colPaper = vec3(0.925, 0.918, 0.894); // #ECEAE4
      vec3 colSand  = vec3(0.831, 0.796, 0.753); // #D4CBC0
      vec3 colTerra = vec3(0.651, 0.294, 0.165); // #A64B2A
      vec3 colAmber = vec3(0.871, 0.659, 0.545); // #DEA88B

      // Visible, sculptural light wash across upper & diagonal planes
      float upperWash = smoothstep(0.05, 0.95, uv.y * 0.75 + (1.0 - uv.x) * 0.25);
      float band = smoothstep(0.22, 0.78, r);
      float ridge = smoothstep(0.45, 0.85, q * 0.6 + r * 0.5);

      vec3 col = mix(colPaper, colSand, upperWash * 0.78 + band * 0.32);
      col = mix(col, colTerra, ridge * (0.34 + upperWash * 0.22));
      col = mix(col, colAmber, smoothstep(0.55, 0.95, q) * 0.36);

      // Keep center readable and warm
      float centerLift = exp(-dot(p * vec2(0.85, 1.3), p * vec2(0.85, 1.3)) * 1.8);
      col = mix(col, colPaper, centerLift * 0.18);

      // Subtle 1.2% film dither to prevent 8-bit banding
      float dither = (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.012;
      col += dither;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
    return s;
  }

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");

  let width = 0, height = 0, raf = 0, visible = true, contextLost = false;
  let lastT = performance.now(), simTime = 0, lastDrawT = 0;

  // Adaptive quality: "high" | "balanced" | "static" (reuses capability check above)
  let quality = (reduce.matches || isSoftware) ? "static" : "high";
  let slowFrames = 0;

  function setQuality(next) {
    if (quality === next) return;
    quality = next;
    slowFrames = 0;
    resize();
    if (quality === "static") {
      stop();
      draw(performance.now());
    }
  }

  function resize() {
    if (contextLost) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const maxDpr = quality === "high" ? 1.5 : 1.0;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    width = Math.round(r.width * dpr);
    height = Math.round(r.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uRes, width, height);
    if (quality === "static" || reduce.matches) draw(lastT);
  }

  function draw(now) {
    raf = 0;
    if (contextLost) return;

    if (quality === "balanced" && now - lastDrawT < 32) {
      if (visible && !document.hidden && !reduce.matches) {
        raf = requestAnimationFrame(draw);
      }
      return;
    }

    const frameMs = now - lastT;
    const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
    lastT = now;
    lastDrawT = now;
    if (quality !== "static" && !reduce.matches) simTime += dt;

    gl.uniform1f(uTime, simTime);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (quality === "high" && frameMs > 36) {
      if (++slowFrames >= 12) setQuality("balanced");
    } else if (quality === "balanced" && frameMs > 55) {
      if (++slowFrames >= 20) setQuality("static");
    } else {
      slowFrames = 0;
    }

    if (visible && !document.hidden && quality !== "static" && !reduce.matches) {
      raf = requestAnimationFrame(draw);
    }
  }

  function start() {
    if (!raf && visible && !document.hidden && !contextLost && quality !== "static" && !reduce.matches) {
      lastT = performance.now();
      raf = requestAnimationFrame(draw);
    }
  }

  function stop() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) start();
    else stop();
  }, { threshold: 0.02 }).observe(hero);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    stop();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    resize();
    start();
  });

  addEventListener("resize", resize, { passive: true });
  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      setQuality("static");
    } else if (!isSoftware) {
      setQuality("high");
      start();
    }
  });

  const smoothstep = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // Pure typographic optical focus shift, scroll cue fade & hero dissolution
  function syncHeroFocus() {
    const y = Math.max(0, window.scrollY || 0);
    const vh = window.innerHeight || 800;
    const cueO = Math.max(0, 1 - y / 56);
    hero.style.setProperty("--cue-o", cueO.toFixed(3));
    if (reduce.matches) {
      hero.style.removeProperty("--hero-lead-o");
      hero.style.removeProperty("--hero-lead-y");
      hero.style.removeProperty("--hero-accent-s");
      hero.style.removeProperty("--hero-o");
      hero.style.removeProperty("--hero-s");
      hero.style.removeProperty("--hero-y");
      hero.classList.add("is-interactive");
      return;
    }
    const t = Math.min(1, y / 220);
    hero.style.setProperty("--hero-lead-o", (1 - t * 0.42).toFixed(3));
    hero.style.setProperty("--hero-lead-y", `${(-t * 5).toFixed(1)}px`);
    hero.style.setProperty("--hero-accent-s", (1 + t * 0.022).toFixed(4));

    const dissolve = smoothstep(vh * 0.08, vh * 0.56, y);
    const heroO = 1 - dissolve;
    hero.style.setProperty("--hero-o", heroO.toFixed(3));
    hero.style.setProperty("--hero-s", (1 - dissolve * 0.045).toFixed(4));
    hero.style.setProperty("--hero-y", `${(-dissolve * 24).toFixed(1)}px`);
    hero.classList.toggle("is-interactive", heroO > 0.05);
  }
  addEventListener("scroll", syncHeroFocus, { passive: true });
  syncHeroFocus();

  resize();
  if (reduce.matches) draw(performance.now());
  else start();
})();
