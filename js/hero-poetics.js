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
  if (!gl) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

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

  let width = 0, height = 0, raf = 0, visible = true;
  let lastT = performance.now(), simTime = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.round(r.width * dpr);
    height = Math.round(r.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uRes, width, height);
    if (reduce.matches) draw(lastT);
  }

  function draw(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (!reduce.matches) simTime += dt;

    gl.uniform1f(uTime, simTime);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (visible && !reduce.matches) {
      raf = requestAnimationFrame(draw);
    }
  }

  function start() {
    if (!raf && visible && !reduce.matches) {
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

  addEventListener("resize", resize, { passive: true });
  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      stop();
      draw(performance.now());
    } else {
      start();
    }
  });

  resize();
  if (reduce.matches) draw(performance.now());
  else start();
})();
