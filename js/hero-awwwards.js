/**
 * hero-awwwards.js
 * Awwwards-winning craft for Flynn Maxwel Portfolio Hero:
 * 1. Ambient WebGL Paper Lighting Canvas (GPU-accelerated dynamic studio light, grain & specular sheen)
 * 2. Tactile Variable Scrub: Proximity-driven spring physics wave elevating and tracking each character
 * 3. Entrance Roll-In with letter masking
 * 4. Butter-smooth scroll handover into #work
 */
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;

  const canvas = hero.querySelector('[data-hero-canvas]');
  const frame = hero.querySelector('[data-frame]');
  const headline = hero.querySelector('#hero-name');
  const content = hero.querySelector('[data-hero-content]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================================
     1. WebGL Ambient Paper Lighting Shader
     ========================================================================== */
  let gl = null;
  let program = null;
  let uResolution, uMouse, uTime, uIntensity;
  let mouseX = 0.5, mouseY = 0.5;
  let targetMouseX = 0.5, targetMouseY = 0.5;
  let mouseIntensity = 0.0;
  let targetIntensity = 0.0;
  let animFrameId = null;

  const VS_SOURCE = `#version 300 es
    in vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FS_SOURCE = `#version 300 es
    precision highp float;
    uniform vec2 u_resolution;
    uniform vec2 u_mouse;
    uniform float u_time;
    uniform float u_intensity;
    out vec4 fragColor;

    // High quality procedural hash noise for fine paper grain
    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution.xy;
      // Invert Y for WebGL texture coordinate match
      vec2 normMouse = vec2(u_mouse.x, 1.0 - u_mouse.y);

      // Base warm gradient (#E6D3C3 -> #EADFD2 -> #F1EBE2)
      vec3 colDark  = vec3(0.902, 0.827, 0.765); // #E6D3C3
      vec3 colMid   = vec3(0.918, 0.875, 0.824); // #EADFD2
      vec3 colLight = vec3(0.945, 0.922, 0.886); // #F1EBE2

      float t = clamp((uv.x * 0.3 + (1.0 - uv.y) * 0.7), 0.0, 1.0);
      vec3 base = mix(colLight, colDark, t * t);

      // Studio pointer lighting pool (warm ambient glow)
      vec2 diff = (uv - normMouse);
      diff.x *= u_resolution.x / u_resolution.y; // Aspect correction
      float dist = length(diff);

      // Smooth wide Gaussian light pool
      float light = exp(-dist * dist * 3.5) * (0.35 + 0.35 * u_intensity);
      vec3 warmLight = vec3(0.98, 0.96, 0.93);

      // Subtle directional paper sheen
      float sheen = max(0.0, 1.0 - dist * 1.8) * 0.12 * u_intensity;

      vec3 color = mix(base, warmLight, clamp(light + sheen, 0.0, 0.6));

      // Ultra-fine micro paper grain (tactile anti-banding film grain)
      float grain = (hash(gl_FragCoord.xy + fract(u_time * 0.01)) - 0.5) * 0.038;
      color += grain;

      fragColor = vec4(color, 1.0);
    }
  `;

  function initWebGL() {
    if (!canvas) return;
    try {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false });
    } catch (e) {
      gl = null;
    }
    if (!gl) return;

    // Compile shaders
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    const vs = compile(gl.VERTEX_SHADER, VS_SOURCE);
    const fs = compile(gl.FRAGMENT_SHADER, FS_SOURCE);
    if (!vs || !fs) return;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    gl.useProgram(program);

    uResolution = gl.getUniformLocation(program, 'u_resolution');
    uMouse = gl.getUniformLocation(program, 'u_mouse');
    uTime = gl.getUniformLocation(program, 'u_time');
    uIntensity = gl.getUniformLocation(program, 'u_intensity');

    // Full screen quad
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
  }

  function resizeCanvas() {
    if (!gl || !canvas || !frame) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = frame.getBoundingClientRect();
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  /* ==========================================================================
     2. Tactile Variable Scrub: Character Span Splitting & Spring Physics
     ========================================================================== */
  const charNodes = [];

  function setupCharacterSpans() {
    if (!headline) return;

    const wordSpans = headline.querySelectorAll('.word');
    wordSpans.forEach((wordSpan) => {
      const text = wordSpan.textContent;
      wordSpan.innerHTML = '';
      
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const span = document.createElement('span');
        span.className = 'k-char';
        span.textContent = ch;
        span.dataset.char = ch;
        wordSpan.appendChild(span);

        charNodes.push({
          el: span,
          // Spring simulation state
          currentScale: 1.0,
          targetScale: 1.0,
          scaleVel: 0,
          currentY: 0,
          targetY: 0,
          yVel: 0,
          currentTracking: 0,
          targetTracking: 0,
          trackingVel: 0,
          // Cached geometry
          rect: null
        });
      }
    });

    updateCharRects();
    window.addEventListener('resize', updateCharRects, { passive: true });
  }

  function updateCharRects() {
    charNodes.forEach((node) => {
      node.rect = node.el.getBoundingClientRect();
    });
  }

  // Pointer position tracking
  let pointerActive = false;
  let pageMouseX = window.innerWidth * 0.5;
  let pageMouseY = window.innerHeight * 0.45;

  function onPointerMove(e) {
    pointerActive = true;
    targetIntensity = 1.0;
    pageMouseX = e.clientX;
    pageMouseY = e.clientY;

    if (frame) {
      const rect = frame.getBoundingClientRect();
      targetMouseX = (e.clientX - rect.left) / rect.width;
      targetMouseY = (e.clientY - rect.top) / rect.height;
    }
  }

  function onPointerLeave() {
    pointerActive = false;
    targetIntensity = 0.0;
    // Reset target state for all characters
    charNodes.forEach((node) => {
      node.targetScale = 1.0;
      node.targetY = 0;
      node.targetTracking = 0;
    });
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave, { passive: true });

  /* ==========================================================================
     3. Combined 60fps Spring & WebGL Render Loop
     ========================================================================== */
  const SPRING_K = 180; // Spring stiffness
  const SPRING_DAMP = 18; // Spring damping
  const RADIUS = 160; // Proximity field radius in pixels

  let lastTime = performance.now();
  let loopRunning = true;

  function renderLoop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;

    // 1. Update WebGL Light Pool Lerp
    mouseX += (targetMouseX - mouseX) * Math.min(1, dt * 7);
    mouseY += (targetMouseY - mouseY) * Math.min(1, dt * 7);
    mouseIntensity += (targetIntensity - mouseIntensity) * Math.min(1, dt * 5);

    if (gl && program) {
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform1f(uTime, now * 0.001);
      gl.uniform1f(uIntensity, mouseIntensity);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // 2. Update Character Springs
    if (!reduceMotion && charNodes.length > 0) {
      let isAnySpringActive = false;

      for (let i = 0; i < charNodes.length; i++) {
        const node = charNodes[i];
        if (!node.rect) continue;

        if (pointerActive) {
          const cx = node.rect.left + node.rect.width * 0.5;
          const cy = node.rect.top + node.rect.height * 0.5;
          const dx = pageMouseX - cx;
          const dy = pageMouseY - cy;
          const dist = Math.hypot(dx, dy);

          if (dist < RADIUS) {
            const influence = Math.cos((dist / RADIUS) * (Math.PI * 0.5));
            node.targetScale = 1.0 + 0.12 * influence;
            node.targetY = -7 * influence;
            node.targetTracking = 0.05 * influence;
          } else {
            node.targetScale = 1.0;
            node.targetY = 0;
            node.targetTracking = 0;
          }
        }

        // Spring integration: Scale
        const fScale = -SPRING_K * (node.currentScale - node.targetScale) - SPRING_DAMP * node.scaleVel;
        node.scaleVel += fScale * dt;
        node.currentScale += node.scaleVel * dt;

        // Spring integration: Elevation (Y)
        const fY = -SPRING_K * (node.currentY - node.targetY) - SPRING_DAMP * node.yVel;
        node.yVel += fY * dt;
        node.currentY += node.yVel * dt;

        // Spring integration: Tracking
        const fTr = -SPRING_K * (node.currentTracking - node.targetTracking) - SPRING_DAMP * node.trackingVel;
        node.trackingVel += fTr * dt;
        node.currentTracking += node.trackingVel * dt;

        // Apply DOM transforms
        const isSettled =
          Math.abs(node.currentScale - node.targetScale) < 0.001 &&
          Math.abs(node.scaleVel) < 0.001 &&
          Math.abs(node.currentY - node.targetY) < 0.01 &&
          Math.abs(node.yVel) < 0.01;

        if (!isSettled) {
          isAnySpringActive = true;
          node.el.style.transform = `translate3d(0, ${node.currentY.toFixed(2)}px, 0) scale(${node.currentScale.toFixed(3)})`;
          node.el.style.marginRight = `${node.currentTracking.toFixed(3)}em`;
        } else if (node.currentScale !== 1.0 || node.currentY !== 0) {
          node.currentScale = 1.0;
          node.currentY = 0;
          node.scaleVel = 0;
          node.yVel = 0;
          node.el.style.transform = '';
          node.el.style.marginRight = '';
        }
      }
    }

    // 3. Scroll Handover to #work
    if (content) {
      const scrollY = window.scrollY || window.pageYOffset;
      const vh = window.innerHeight;
      if (scrollY > 0 && scrollY < vh * 1.2) {
        const progress = Math.min(scrollY / (vh * 0.7), 1);
        content.style.transform = `translate3d(0, ${-(progress * 50).toFixed(1)}px, 0) scale(${(1 - progress * 0.04).toFixed(3)})`;
        content.style.opacity = `${(1 - progress * 0.85).toFixed(3)}`;
      } else if (scrollY === 0 && content.style.transform) {
        content.style.transform = '';
        content.style.opacity = '';
      }
    }

    if (loopRunning) {
      animFrameId = requestAnimationFrame(renderLoop);
    }
  }

  /* ==========================================================================
     4. Entrance Animation & Init
     ========================================================================== */
  function init() {
    setupCharacterSpans();
    initWebGL();

    // Staggered letter-by-letter reveal on entrance
    if (!reduceMotion && headline) {
      headline.classList.add('is-animating');
      const chars = headline.querySelectorAll('.k-char');
      chars.forEach((c, idx) => {
        c.style.transitionDelay = `${(idx * 0.018 + 0.1).toFixed(3)}s`;
      });
      requestAnimationFrame(() => {
        headline.classList.add('is-ready');
        setTimeout(() => {
          updateCharRects();
        }, 1200);
      });
    }

    animFrameId = requestAnimationFrame(renderLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
