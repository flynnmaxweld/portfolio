/**
 * Scans assets/beyond/photography/, extracts real EXIF device & camera settings
 * (no date, no file size), and updates <ol hidden data-source="photography">
 * in index.html.
 *
 * Usage: node tools/sync-photos.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const photoDir = path.join(root, 'assets', 'beyond', 'photography');
const indexPath = path.join(root, 'index.html');

function parseTiffExif(buf, tiffStart) {
  const le = buf.toString('ascii', tiffStart, tiffStart + 2) === 'II';
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const tags = {};
  const TAG_NAMES = {
    0x010f: 'Make',
    0x0110: 'Model',
    0x8769: 'ExifIFD',
    0x829a: 'ExposureTime',
    0x829d: 'FNumber',
    0x8827: 'ISO',
    0x920a: 'FocalLength',
    0xa405: 'FocalLength35',
  };
  function readIFD(offset) {
    if (!offset || tiffStart + offset + 2 > buf.length) return;
    const count = u16(tiffStart + offset);
    for (let i = 0; i < count; i++) {
      const e = tiffStart + offset + 2 + i * 12;
      if (e + 12 > buf.length) break;
      const tag = u16(e);
      const type = u16(e + 2);
      const cnt = u32(e + 4);
      const valOff =
        (type === 2 && cnt > 4) || (type === 5 && cnt >= 1) || (type === 10 && cnt >= 1)
          ? tiffStart + u32(e + 8)
          : e + 8;
      if (tag === 0x8769) {
        readIFD(u32(e + 8));
        continue;
      }
      const name = TAG_NAMES[tag];
      if (!name) continue;
      if (type === 2 && valOff + cnt <= buf.length) {
        tags[name] = buf.toString('ascii', valOff, valOff + cnt).replace(/\0+$/, '').trim();
      } else if (type === 3) {
        tags[name] = u16(e + 8);
      } else if (type === 5 && valOff + 8 <= buf.length) {
        const num = u32(valOff);
        const den = u32(valOff + 4);
        tags[name] = den ? num / den : 0;
      }
    }
  }
  try {
    readIFD(u32(tiffStart + 4));
  } catch (_) {
    return {};
  }
  return tags;
}

function readPhotoExif(filePath) {
  const buf = fs.readFileSync(filePath);
  let tiffStart = -1;
  const exifIdx = buf.indexOf('Exif\0\0');
  if (exifIdx !== -1) tiffStart = exifIdx + 6;
  else {
    const ii = buf.indexOf('II*\0');
    const mm = buf.indexOf('MM\0*');
    tiffStart = ii !== -1 ? ii : mm;
  }
  if (tiffStart === -1) return {};
  const t = parseTiffExif(buf, tiffStart);

  let device = '';
  if (t.Make || t.Model) {
    const make = (t.Make || '').trim();
    const model = (t.Model || '').trim();
    const cleanMake = make.toLowerCase() === 'samsung' ? 'Samsung' : make;
    device = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${cleanMake} ${model}`.trim();
  }

  const parts = [];
  const fl = t.FocalLength35 || t.FocalLength;
  if (fl) parts.push(`${Number(fl.toFixed(1))}mm`);
  if (t.FNumber) parts.push(`f/${Number(t.FNumber.toFixed(1))}`);
  if (t.ExposureTime) {
    parts.push(t.ExposureTime < 1 ? `1/${Math.round(1 / t.ExposureTime)}s` : `${Number(t.ExposureTime.toFixed(1))}s`);
  }
  if (t.ISO) parts.push(`ISO ${t.ISO}`);

  return { device, settings: parts.join(' · ') };
}

const exts = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif']);
const files = fs
  .readdirSync(photoDir)
  .filter((f) => exts.has(path.extname(f).toLowerCase()))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

const html = fs.readFileSync(indexPath, 'utf8');
const olMatch = html.match(/<ol hidden data-source="photography"[\s\S]*?<\/ol>/);
if (!olMatch) {
  console.error('Could not find <ol hidden data-source="photography"> in index.html');
  process.exit(1);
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
  const exif = readPhotoExif(path.join(photoDir, file));
  let attrs = existingMeta.get(rel) || `src="${rel}" alt="Photograph ${idx + 1}" width="1500" height="2000"`;
  attrs = attrs.replace(/\s*data-device="[^"]*"/g, '').replace(/\s*data-settings="[^"]*"/g, '');
  if (exif.device) attrs += ` data-device="${exif.device}"`;
  if (exif.settings) attrs += ` data-settings="${exif.settings}"`;
  return `        <li><img ${attrs}></li>`;
});

const updatedOl = `<ol hidden data-source="photography" data-title="Photography" data-kind="Photograph">\n${lines.join('\n')}\n      </ol>`;
fs.writeFileSync(indexPath, html.replace(olMatch[0], updatedOl), 'utf8');
console.log(`Synced ${files.length} photos with EXIF metadata.`);
