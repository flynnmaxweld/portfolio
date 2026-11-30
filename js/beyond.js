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

  const tintFromCover = (url) => {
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
        const pick = (from) => colors[Math.min(from, colors.length - 1)];
        const pastel = (color) => color ? `rgb(${Math.round(color.r * .35 + 255 * .65)} ${Math.round(color.g * .35 + 255 * .65)} ${Math.round(color.b * .35 + 255 * .65)})` : '#e9d9e4';
        dialog.style.setProperty('--glass-a', pastel(pick(0)));
        dialog.style.setProperty('--glass-b', pastel(pick(Math.floor(colors.length * .65))));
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
    dialog.style.setProperty('--artwork', `url("${track.dataset.cover}")`);
    tintFromCover(track.dataset.cover);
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
  let items = [];
  let position = 0;
  let previousFocus;
  const showImage = () => {
    const image = items[position].querySelector('img').cloneNode(true);
    image.removeAttribute('width');
    image.removeAttribute('height');
    image.loading = 'eager';
    const syncAspect = () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      const ratio = image.naturalWidth / image.naturalHeight;
      image.style.setProperty('--ar', ratio);
      image.style.setProperty('--sq', Math.sqrt(ratio));
    };
    if (image.complete && image.naturalWidth) syncAspect();
    else image.addEventListener('load', syncAspect, { once: true });
    media.replaceChildren(image);
    count.textContent = `${position + 1} of ${items.length}`;
  };
  const closeGallery = () => {
    gallery.hidden = true;
    document.body.style.overflow = '';
    previousFocus?.focus();
  };
  document.querySelectorAll('[data-gallery-open]').forEach((button) => button.addEventListener('click', () => {
    const source = document.querySelector(`[data-source="${button.dataset.galleryOpen}"]`);
    items = [...source.querySelectorAll('li')];
    if (!items.length) return;
    position = 0;
    previousFocus = button;
    showImage();
    gallery.hidden = false;
    document.body.style.overflow = 'hidden';
    gallery.querySelector('[data-g-close]').focus();
  }));
  gallery.querySelector('[data-g-close]').addEventListener('click', closeGallery);
  gallery.querySelector('[data-g-prev]').addEventListener('click', () => { position = (position - 1 + items.length) % items.length; showImage(); });
  gallery.querySelector('[data-g-next]').addEventListener('click', () => { position = (position + 1) % items.length; showImage(); });
  document.addEventListener('keydown', (event) => {
    if (gallery.hidden) return;
    if (event.key === 'Escape') closeGallery();
    if (event.key === 'ArrowLeft') gallery.querySelector('[data-g-prev]').click();
    if (event.key === 'ArrowRight') gallery.querySelector('[data-g-next]').click();
  });
})();
