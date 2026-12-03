/**
 * Scans assets/beyond/photography/, reads image dimensions (WebP/PNG/JPEG),
 * and updates <ol hidden data-source="photography"> and [data-photo-count] in index.html.
 *
 * Usage:
 *   node tools/sync-photos.cjs          (one-shot sync)
 *   node tools/sync-photos.cjs --watch  (auto-sync whenever photos are added/removed)
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const photoDir = path.join(root, 'assets', 'beyond', 'photography');
const indexPath = path.join(root, 'index.html');
const exts = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif']);

function readDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (ext === '.png' && buf.length >= 24 && buf.toString('ascii', 1, 4) === 'PNG') {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (ext === '.webp' && buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X' && buf.length >= 30) {
        return {
          width: 1 + buf.readUIntLE(24, 3),
          height: 1 + buf.readUIntLE(27, 3),
        };
      }
      if (chunk === 'VP8 ' && buf.length >= 30) {
        return {
          width: buf.readUInt16LE(26) & 0x3fff,
          height: buf.readUInt16LE(28) & 0x3fff,
        };
      }
      if (chunk === 'VP8L' && buf.length >= 25) {
        const b = buf.readUInt32LE(21);
        return {
          width: (b & 0x3fff) + 1,
          height: ((b >> 14) & 0x3fff) + 1,
        };
      }
    }
    if ((ext === '.jpg' || ext === '.jpeg') && buf.length > 4) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xc3) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
  } catch (_) {}
  return { width: 1500, height: 2000 };
}

function syncPhotos() {
  const files = fs
    .readdirSync(photoDir)
    .filter((f) => exts.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  const html = fs.readFileSync(indexPath, 'utf8');
  const olMatch = html.match(/<ol hidden data-source="photography"[\s\S]*?<\/ol>/);
  if (!olMatch) {
    console.error('Could not find <ol hidden data-source="photography"> in index.html');
    return;
  }

  const existingMeta = new Map();
  const liRegex = /<li>\s*<img\s+([^>]+)>\s*<\/li>/g;
  let m;
  while ((m = liRegex.exec(olMatch[0])) !== null) {
    const attrs = m[1];
    const srcMatch = attrs.match(/src="([^"]+)"/);
    if (srcMatch) existingMeta.set(srcMatch[1], attrs);
  }

  const lines = files.map((file, idx) => {
    const rel = `assets/beyond/photography/${file}`;
    let attrs = existingMeta.get(rel);
    if (!attrs) {
      const { width, height } = readDimensions(path.join(photoDir, file));
      attrs = `src="${rel}" alt="Photograph ${idx + 1}" width="${width}" height="${height}"`;
    }
    attrs = attrs.replace(/\s*data-device="[^"]*"/g, '').replace(/\s*data-settings="[^"]*"/g, '');
    return `        <li><img ${attrs}></li>`;
  });

  const updatedOl = `<ol hidden data-source="photography" data-title="Photography" data-kind="Photograph">\n${lines.join('\n')}\n      </ol>`;
  let nextHtml = html.replace(olMatch[0], updatedOl);
  nextHtml = nextHtml.replace(
    /(data-photo-count>)Analog Archive · \d+ Frames(<\/span>)/,
    `$1Analog Archive · ${files.length} Frames$2`
  );

  if (nextHtml !== html) {
    fs.writeFileSync(indexPath, nextHtml, 'utf8');
    console.log(`[sync-photos] Updated index.html (${files.length} photos).`);
  } else {
    console.log(`[sync-photos] Up to date (${files.length} photos).`);
  }
}

syncPhotos();

if (process.argv.includes('--watch')) {
  let timer = 0;
  console.log(`[sync-photos] Watching ${photoDir} for changes...`);
  fs.watch(photoDir, () => {
    clearTimeout(timer);
    timer = setTimeout(syncPhotos, 200);
  });
}
