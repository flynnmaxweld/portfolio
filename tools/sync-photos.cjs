/**
 * Scans assets/beyond/photography/ and updates <ol hidden data-source="photography">
 * in index.html so any number of photos placed in the folder appear in both the
 * animated filmstrip and the photography gallery.
 *
 * Usage: node tools/sync-photos.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const photoDir = path.join(root, 'assets', 'beyond', 'photography');
const indexPath = path.join(root, 'index.html');

const exts = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif']);
const files = fs
  .readdirSync(photoDir)
  .filter((f) => exts.has(path.extname(f).toLowerCase()))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

const html = fs.readFileSync(indexPath, 'utf8');

// Preserve existing alt/width/height for known files
const existingMeta = new Map();
const olMatch = html.match(/<ol hidden data-source="photography"[\s\S]*?<\/ol>/);
if (!olMatch) {
  console.error('Could not find <ol hidden data-source="photography"> in index.html');
  process.exit(1);
}

const liRegex = /<li>\s*<img\s+([^>]+)>\s*<\/li>/g;
let m;
while ((m = liRegex.exec(olMatch[0])) !== null) {
  const attrs = m[1];
  const srcMatch = attrs.match(/src="([^"]+)"/);
  if (srcMatch) existingMeta.set(srcMatch[1], attrs);
}

const lines = files.map((file, idx) => {
  const rel = `assets/beyond/photography/${file}`;
  if (existingMeta.has(rel)) {
    return `        <li><img ${existingMeta.get(rel)}></li>`;
  }
  return `        <li><img src="${rel}" alt="Photograph ${idx + 1} from the analog archive" width="1500" height="2000"></li>`;
});

const updatedOl = `<ol hidden data-source="photography" data-title="Photography" data-kind="Photograph">\n${lines.join('\n')}\n      </ol>`;
const updatedHtml = html.replace(olMatch[0], updatedOl);

fs.writeFileSync(indexPath, updatedHtml, 'utf8');
console.log(`Synced ${files.length} photos from assets/beyond/photography/ into index.html.`);
