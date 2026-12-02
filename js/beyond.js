(() => {
  const dialog = document.querySelector('[data-songs]');
  const opener = document.querySelector('[data-open-songs]');
  if (!dialog || !opener) return;

  const tracks = [...dialog.querySelectorAll('[data-song]')];
  const audio = dialog.querySelector('[data-audio]');
  const art = dialog.querySelector('[data-now-art]');
  const title = dialog.querySelector('[data-now-song]');
  const artist = dialog.querySelector('[data-now-artist]');
  const at = dialog.querySelector('[data-now-at]');
  const length = dialog.querySelector('[data-now-len]');
  const fill = dialog.querySelector('[data-now-fill]');
  const toggle = dialog.querySelector('[data-toggle]');
  const status = dialog.querySelector('[data-status]');
  const side = dialog.querySelector('.deck__side');
  side.append(dialog.querySelector('.deck__controls'));
  tracks.forEach(track => {
    const cover = document.createElement('img');
    cover.className = 'track__art';
    cover.src = track.dataset.cover.replace('/600x600bb.', '/100x100bb.');
    cover.alt = '';
    cover.loading = 'lazy';
    track.prepend(cover);
    const eq = document.createElement('span');
    eq.className = 'track__eq';
    eq.setAttribute('aria-hidden', 'true');
    eq.innerHTML = '<i></i><i></i><i></i>';
    track.append(eq);
  });
  let current = 0;
  let colorRequest = 0;
  const playbackFailed = () => {
    status.textContent = 'Preview unavailable. Choose another song.';
    status.hidden = false;
    toggle.disabled = true;
    dialog.classList.remove('is-playing');
  };
  const playPreview = () => audio.play().catch(playbackFailed);

  const musicFrame = document.querySelector('[data-music-frame]');
  const vinylArt = musicFrame?.querySelector('[data-vinyl-art]');
  const sleeveArt = musicFrame?.querySelector('[data-sleeve-art]');
  const backdropArt = musicFrame?.querySelector('[data-backdrop-art]');

  const TRACK_PALETTES = {
    '1341233472': [[214, 152, 92], [166, 88, 52], [112, 64, 48]],   // All Out of Love
    '1286900030': [[64, 196, 188], [218, 86, 148], [88, 92, 196]],  // Lost in the Wild
    '1515463768': [[212, 68, 58], [228, 174, 76], [96, 44, 44]],    // Saitama Theme
    '1754219314': [[196, 126, 78], [148, 96, 68], [218, 186, 142]], // Ho Hey
    '914556575':  [[78, 132, 206], [168, 184, 212], [48, 74, 128]], // Where Do Broken Hearts Go
    '1262456924': [[164, 92, 214], [228, 112, 98], [62, 74, 148]],  // Need Somebody
    '1573372885': [[186, 164, 126], [118, 142, 112], [142, 112, 88]], // Beige
    '1441846933': [[56, 188, 204], [232, 126, 74], [48, 98, 128]],  // Wonderlust
    '1384019299': [[214, 62, 72], [234, 132, 68], [92, 36, 44]],    // Ashes
  };

  const applyPalette = (c1, c2, c3) => {
    const glow = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
    dialog.style.setProperty('--glass-a', glow(c1, 0.48));
    dialog.style.setProperty('--glass-b', glow(c2, 0.34));
    dialog.style.setProperty('--glass-c', glow(c3, 0.28));
    dialog.style.setProperty('--music-accent', `rgb(${c1[0]}, ${c1[1]}, ${c1[2]})`);
    if (musicFrame) {
      musicFrame.style.setProperty('--music-glow-a', glow(c1, 0.48));
      musicFrame.style.setProperty('--music-glow-b', glow(c2, 0.32));
    }
  };

  const tintFromCover = (url, songId) => {
    const fallback = TRACK_PALETTES[songId];
    if (fallback) applyPalette(fallback[0], fallback[1], fallback[2]);
    const request = ++colorRequest;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (request !== colorRequest) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 32, 32);
        const pixels = context.getImageData(0, 0, 32, 32).data;
        const colors = [];
        for (let i = 0; i < pixels.length; i += 16) {
          const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
          const saturation = Math.max(r, g, b) - Math.min(r, g, b);
          if (saturation > 24 && (r + g + b) > 125 && (r + g + b) < 680) colors.push({ r, g, b, saturation });
        }
        colors.sort((a, b) => b.saturation - a.saturation);
        const dist = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
        const c1 = colors[0];
        const c2 = (c1 && colors.find(c => dist(c, c1) > 95)) || colors[Math.floor(colors.length * 0.5)] || c1;
        const c3 = (c1 && colors.find(c => dist(c, c1) > 95 && dist(c, c2) > 95)) || c2;
        if (c1) applyPalette([c1.r, c1.g, c1.b], [c2.r, c2.g, c2.b], [c3.r, c3.g, c3.b]);
      } catch (_) {
        // The artwork still provides a blurred tint if its server disallows canvas reads.
      }
    };
    image.src = url.replace('/600x600bb.', '/100x100bb.');
  };

  const time = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const updateProgress = () => {
    at.textContent = time(audio.currentTime || 0);
    length.textContent = time(Number.isFinite(audio.duration) ? audio.duration : 30);
    fill.style.width = `${audio.duration ? Math.min(100, audio.currentTime / audio.duration * 100) : 0}%`;
  };
  const setTrack = (index, play = false) => {
    current = (index + tracks.length) % tracks.length;
    const track = tracks[current];
    audio.pause();
    audio.src = track.dataset.preview;
    status.hidden = true;
    status.textContent = '';
    toggle.disabled = false;
    art.classList.remove('is-in');
    art.src = track.dataset.cover;
    if (vinylArt) vinylArt.src = track.dataset.cover;
    if (sleeveArt) sleeveArt.src = track.dataset.cover;
    if (backdropArt) backdropArt.src = track.dataset.cover;
    dialog.style.setProperty('--artwork', `url("${track.dataset.cover}")`);
    tintFromCover(track.dataset.cover, track.dataset.song);
    art.onload = () => art.classList.add('is-in');
    title.textContent = track.querySelector('.track__song').textContent;
    artist.textContent = track.querySelector('.track__artist').textContent;
    tracks.forEach((item, i) => item.setAttribute('aria-current', String(i === current)));
    if (dialog.open) track.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    dialog.classList.remove('is-playing');
    toggle.setAttribute('aria-label', 'Play');
    updateProgress();
    if (play) playPreview();
  };

  if (tracks.length) tintFromCover(tracks[0].dataset.cover, tracks[0].dataset.song);

  opener.addEventListener('click', () => {
    setTrack(current);
    dialog.showModal();
    dialog.setAttribute('tabindex', '-1');
    dialog.focus({ preventScroll: true });
  });
  dialog.querySelector('[data-songs-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => audio.pause());
  tracks.forEach((track, index) => track.addEventListener('click', () => setTrack(index, true)));
  toggle.addEventListener('click', () => audio.paused ? playPreview() : audio.pause());
  dialog.querySelector('[data-prev]').addEventListener('click', () => setTrack(current - 1, true));
  dialog.querySelector('[data-next]').addEventListener('click', () => setTrack(current + 1, true));
  audio.addEventListener('play', () => { dialog.classList.add('is-playing'); toggle.setAttribute('aria-label', 'Pause'); });
  audio.addEventListener('pause', () => { dialog.classList.remove('is-playing'); toggle.setAttribute('aria-label', 'Play'); });
  audio.addEventListener('timeupdate', updateProgress);
  audio.addEventListener('loadedmetadata', updateProgress);
  audio.addEventListener('ended', () => setTrack(current + 1, true));
  audio.addEventListener('error', () => { if (dialog.open) playbackFailed(); });

  const gallery = document.querySelector('[data-gallery]');
  if (!gallery) return;
  const media = gallery.querySelector('[data-g-media]');
  const count = gallery.querySelector('[data-g-count]');
  const deviceRow = gallery.querySelector('[data-g-device-row]');
  const deviceVal = gallery.querySelector('[data-g-device]');
  const settingsRow = gallery.querySelector('[data-g-settings-row]');
  const settingsVal = gallery.querySelector('[data-g-settings]');
  const strip = gallery.querySelector('[data-g-strip]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Hydrate Photography cinema crossfade reel dynamically from [data-source="photography"]
  const photoSource = document.querySelector('[data-source="photography"]');
  const photoReel = document.querySelector('[data-photo-reel]');
  const photoCountBadge = document.querySelector('[data-photo-count]');
  if (photoSource && photoReel) {
    const imgs = [...photoSource.querySelectorAll('li img')];
    if (imgs.length) {
      if (photoCountBadge) photoCountBadge.textContent = `Analog Archive · ${imgs.length} Frames`;
      const slots = [...photoReel.querySelectorAll('.photo-reel__img')];
      if (slots.length >= 2 && imgs.length > 1 && !reduceMotion.matches) {
        let reelIdx = 0;
        let activeSlot = 0;
        slots[0].src = imgs[0].getAttribute('src');
        slots[1].src = imgs[1].getAttribute('src');
        setInterval(() => {
          reelIdx = (reelIdx + 1) % imgs.length;
          const nextSlot = 1 - activeSlot;
          const nextImg = slots[nextSlot];
          nextImg.src = imgs[reelIdx].getAttribute('src');
          nextImg.classList.add('is-active');
          slots[activeSlot].classList.remove('is-active');
          activeSlot = nextSlot;
        }, 5500);
      }
    }
  }

  // Scroll-driven masking reveal & subtle parallax for Photography & Music frames
  const beyond = document.querySelector('[data-beyond]');
  if (beyond && !reduceMotion.matches) {
    const frames = [...beyond.querySelectorAll('.beyond-frame')];
    if (frames.length) {
      beyond.classList.add('is-live');
      let bRaf = 0;
      let beyondNear = false;
      const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
      const updateBeyond = () => {
        bRaf = 0;
        const vh = window.innerHeight || 900;
        frames.forEach((frame, idx) => {
          const r = frame.getBoundingClientRect();
          const enterStart = vh * (0.98 - idx * 0.04);
          const enterEnd = vh * 0.36;
          const reveal = clamp((enterStart - r.top) / Math.max(1, enterStart - enterEnd), 0, 1);
          const eased = 1 - Math.pow(1 - reveal, 3);
          const centerOffset = ((r.top + r.height / 2) - vh / 2) / vh;
          frame.style.setProperty('--reveal', eased.toFixed(4));
          frame.style.setProperty('--parallax', clamp(centerOffset, -1, 1).toFixed(4));
        });
      };
      const onBeyondScroll = () => {
        if (beyondNear && !bRaf) bRaf = requestAnimationFrame(updateBeyond);
      };
      new IntersectionObserver(
        (entries) => {
          beyondNear = entries[entries.length - 1].isIntersecting;
          if (beyondNear) onBeyondScroll();
        },
        { rootMargin: '30% 0px' }
      ).observe(beyond);
      window.addEventListener('scroll', onBeyondScroll, { passive: true });
      window.addEventListener('resize', () => { if (beyondNear) onBeyondScroll(); }, { passive: true });
      updateBeyond();
    }
  }
  let items = [];
  let position = 0;
  let previousFocus;

  const sampleAmbient = (img) => {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, 24, 24);
      const data = ctx.getImageData(0, 0, 24, 24).data;
      let r1 = 0, g1 = 0, b1 = 0, n1 = 0;
      let r2 = 0, g2 = 0, b2 = 0, n2 = 0;
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        if (lum > 35 && lum < 230) {
          if (i < data.length / 2) { r1 += r; g1 += g; b1 += b; n1++; }
          else { r2 += r; g2 += g; b2 += b; n2++; }
        }
      }
      if (n1) gallery.style.setProperty('--amb-a', `rgba(${Math.round(r1 / n1)}, ${Math.round(g1 / n1)}, ${Math.round(b1 / n1)}, 0.42)`);
      if (n2) gallery.style.setProperty('--amb-b', `rgba(${Math.round(r2 / n2)}, ${Math.round(g2 / n2)}, ${Math.round(b2 / n2)}, 0.28)`);
    } catch (_) {
      gallery.style.removeProperty('--amb-a');
      gallery.style.removeProperty('--amb-b');
    }
  };

  const showImage = (dir = 0) => {
    const image = items[position].querySelector('img').cloneNode(true);
    image.removeAttribute('width');
    image.removeAttribute('height');
    image.loading = 'eager';
    const onReady = () => {
      if (image.naturalWidth && image.naturalHeight) {
        const ratio = image.naturalWidth / image.naturalHeight;
        image.style.setProperty('--ar', ratio);
        image.style.setProperty('--sq', Math.sqrt(ratio));
      }
      sampleAmbient(image);
    };
    if (image.complete && image.naturalWidth) onReady();
    else image.addEventListener('load', onReady, { once: true });

    media.style.transition = '';
    media.style.transform = '';
    media.style.opacity = '';
    if (dir && !reduceMotion.matches) {
      image.style.setProperty('--dir', String(dir));
      image.classList.add('is-in');
    }
    media.replaceChildren(image);
    count.textContent = `${String(position + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
    const dev = image.dataset.device || '';
    const set = image.dataset.settings || '';
    if (deviceRow && deviceVal) {
      deviceVal.textContent = dev;
      deviceRow.hidden = !dev;
    }
    if (settingsRow && settingsVal) {
      settingsVal.textContent = set;
      settingsRow.hidden = !set;
    }
    if (strip) {
      strip.querySelectorAll('.gallery__thumb').forEach((btn, idx) => {
        const active = idx === position;
        btn.setAttribute('aria-current', String(active));
        if (active) {
          const targetLeft = btn.offsetLeft - strip.clientWidth / 2 + btn.clientWidth / 2;
          strip.scrollTo({ left: Math.max(0, targetLeft), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
      });
    }
  };

  const stepGallery = (dir) => {
    if (!items.length) return;
    position = (position + dir + items.length) % items.length;
    showImage(dir);
  };

  const closeGallery = () => {
    gallery.hidden = true;
    document.body.style.overflow = '';
    media.style.transition = '';
    media.style.transform = '';
    media.style.opacity = '';
    previousFocus?.focus();
  };

  document.querySelectorAll('[data-gallery-open]').forEach((button) => button.addEventListener('click', () => {
    const source = document.querySelector(`[data-source="${button.dataset.galleryOpen}"]`);
    items = [...source.querySelectorAll('li')];
    if (!items.length) return;
    if (strip) {
      const frag = document.createDocumentFragment();
      items.forEach((li, idx) => {
        const srcImg = li.querySelector('img');
        if (!srcImg) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gallery__thumb';
        btn.setAttribute('aria-label', `View photograph ${idx + 1}`);
        const img = document.createElement('img');
        img.src = srcImg.getAttribute('src');
        img.alt = '';
        img.decoding = 'async';
        img.loading = 'lazy';
        btn.append(img);
        btn.addEventListener('click', () => {
          const dir = idx === position ? 0 : idx > position ? 1 : -1;
          position = idx;
          showImage(dir);
        });
        frag.append(btn);
      });
      strip.replaceChildren(frag);
    }
    position = 0;
    previousFocus = button;
    showImage(0);
    gallery.hidden = false;
    document.body.style.overflow = 'hidden';
    gallery.querySelector('[data-g-close]').focus();
  }));

  gallery.querySelector('[data-g-close]').addEventListener('click', closeGallery);
  gallery.querySelector('[data-g-prev]').addEventListener('click', () => stepGallery(-1));
  gallery.querySelector('[data-g-next]').addEventListener('click', () => stepGallery(1));
  gallery.addEventListener('click', (e) => {
    if (e.target === gallery) closeGallery();
  });

  // 1:1 finger-tracked swipe (horizontal = prev/next, vertical down = close)
  let gDrag = null;
  gallery.addEventListener('touchstart', (e) => {
    if (gallery.hidden || e.touches.length !== 1 || e.target.closest('button')) return;
    const t = e.touches[0];
    gDrag = { x0: t.clientX, y0: t.clientY, dx: 0, dy: 0, t0: performance.now(), axis: null };
    media.style.transition = 'none';
  }, { passive: true });
  gallery.addEventListener('touchmove', (e) => {
    if (!gDrag || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - gDrag.x0;
    const dy = t.clientY - gDrag.y0;
    if (!gDrag.axis) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) gDrag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      else return;
    }
    e.preventDefault();
    gDrag.dx = dx;
    gDrag.dy = dy;
    if (gDrag.axis === 'x') {
      const s = 1 - Math.min(0.05, Math.abs(dx) / 2400);
      const o = 1 - Math.min(0.35, Math.abs(dx) / 900);
      media.style.transform = `translate3d(${dx.toFixed(1)}px, 0, 0) scale(${s.toFixed(4)})`;
      media.style.opacity = o.toFixed(3);
    } else if (dy > 0) {
      const o = 1 - Math.min(0.6, dy / 360);
      media.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
      media.style.opacity = o.toFixed(3);
    }
  }, { passive: false });
  const endGalleryDrag = () => {
    if (!gDrag) return;
    const { dx, dy, t0, axis } = gDrag;
    gDrag = null;
    if (!axis) return;
    const dt = performance.now() - t0;
    if (axis === 'x') {
      const flick = Math.abs(dx) > 28 && dt < 280;
      const far = Math.abs(dx) > innerWidth * 0.18;
      if (flick || far) {
        stepGallery(dx < 0 ? 1 : -1);
        return;
      }
    } else if (axis === 'y' && dy > 95) {
      closeGallery();
      return;
    }
    media.style.transition = 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease';
    media.style.transform = '';
    media.style.opacity = '';
  };
  gallery.addEventListener('touchend', endGalleryDrag, { passive: true });
  gallery.addEventListener('touchcancel', endGalleryDrag, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (gallery.hidden) return;
    if (event.key === 'Escape') closeGallery();
    if (event.key === 'ArrowLeft') stepGallery(-1);
    if (event.key === 'ArrowRight') stepGallery(1);
    if (event.key === 'Tab') {
      const focusables = [...gallery.querySelectorAll('button:not([disabled])')];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
})();
