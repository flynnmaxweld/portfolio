(() => {
  const canvas = document.querySelector('[data-sculpture]');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const button = canvas.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const rings = [];
  // Sweep elliptical wire loops around a gently folded ring.
  for (let rib = 0; rib < 42; rib++) {
    const u = tau * rib / 42;
    const points = [];
    for (let step = 0; step <= 72; step++) {
      const v = tau * step / 72;
      const radial = .64 + .32 * Math.cos(v) + .08 * Math.sin(u * 2);
      const skew = .24 * Math.sin(v);
      points.push([
        radial * Math.cos(u) - skew * Math.sin(u),
        .37 * Math.sin(v) + .24 * Math.sin(2 * u),
        radial * Math.sin(u) + skew * Math.cos(u)
      ]);
    }
    rings.push(points);
  }

  let angle = .55;
  let size = 0;
  function paint() {
    if (!size) return;
    const scale = size * .45;
    const segments = [];
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (const ring of rings) {
      let previous;
      for (const [x, y, z] of ring) {
        const side = x * cos - z * sin;
        const back = x * sin + z * cos;
        const up = y * .84 - back * .54;
        const depth = y * .54 + back * .84;
        const point = {
          x: (side * .91 - up * .415) * scale,
          y: (side * .415 + up * .91) * scale,
          z: depth
        };
        if (previous) segments.push([previous, point]);
        previous = point;
      }
    }
    segments.sort((a,b) => a[0].z - b[0].z);
    context.clearRect(0, 0, size, size);
    context.save();
    context.translate(size / 2, size * .49);
    context.lineWidth = Math.max(1.15, size * .0043);
    context.lineCap = 'round';
    for (const [a,b] of segments) {
      const tangent = Math.atan2(b.y-a.y, b.x-a.x);
      const glint = Math.pow(Math.abs(Math.cos(tangent + .75)), 5);
      const light = 28 + 13 * a.z + 39 * glint;
      context.strokeStyle = 'hsl(20 33% ' + light + '%)';
      context.beginPath();
      context.moveTo(a.x,a.y);
      context.lineTo(b.x,b.y);
      context.stroke();
    }
    context.restore();
  }

  button.hidden = false;
  new ResizeObserver(() => {
    size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio, 2));
    if (size) context.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
    paint();
  }).observe(canvas);

  let frame = 0;
  let velocity = 0;
  function coast() {
    cancelAnimationFrame(frame);
    let last = performance.now();
    function advance(now) {
      const dt = Math.min(now-last, 40);
      last = now;
      angle += velocity * dt;
      velocity *= Math.exp(-dt / 150);
      paint();
      if (Math.abs(velocity) > .00008 && !reduced.matches) frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }

  let drag = null;
  let dragged = false;
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    cancelAnimationFrame(frame);
    velocity = 0;
    dragged = false;
    drag = { id: event.pointerId, start: event.clientX, last: event.clientX, time: event.timeStamp };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!dragged && Math.abs(event.clientX - drag.start) < 5) return;
    dragged = true;
    const delta = (event.clientX - drag.last) * 3.6 / size;
    angle += delta;
    velocity = delta / Math.max(12, event.timeStamp - drag.time);
    drag.last = event.clientX;
    drag.time = event.timeStamp;
    paint();
  });
  button.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (dragged && !reduced.matches && event.timeStamp - drag.time < 80) coast();
    drag = null;
  });
  button.addEventListener('lostpointercapture', () => { drag = null; });
  button.addEventListener('click', event => {
    if (dragged && event.detail) return;
    if (reduced.matches) {
      angle += tau / 8;
      paint();
    } else {
      velocity = .005;
      coast();
    }
  });
})();
