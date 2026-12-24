#!/usr/bin/env node
// After `npx expo export --platform web --output-dir dist-web`: make the web app work offline and installable.
//   node scripts/make-offline.js dist-web
// Writes dist-web/sw.js (scripts/sw.template.js with this build's version and file lists) and
// dist-web/offline.json (what "Use offline" in Settings can save), copies the install icons and the web manifest from
// web-offline/, and links the manifest and the icons in dist-web/index.html. Safe to run twice.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const out = path.resolve(process.argv[2] || 'dist-web');
const here = path.resolve(__dirname, '..');
const BASE = '/app/';
if (!fs.existsSync(path.join(out, 'index.html'))) {
  console.error(`${out}/index.html is not there: run the web export first.`);
  process.exit(1);
}

// 1. the install files: manifest and icons (web-offline/ in the repo)
const src = path.join(here, 'web-offline');
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(out, f));

// 2. index.html: the manifest, the icons and the colours for an installed app
const indexPath = path.join(out, 'index.html');
let index = fs.readFileSync(indexPath, 'utf8');
const MARK = '<!-- xifo-offline -->';
if (!index.includes(MARK)) {
  const head = [
    MARK,
    `<link rel="manifest" href="${BASE}manifest.json">`,
    `<link rel="apple-touch-icon" href="${BASE}icon-192.png">`,
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="XIFO">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  ].join('\n');
  index = index.replace('</head>', head + '\n</head>');
  fs.writeFileSync(indexPath, index);
}

// 3. every file of the build, sorted into what is saved when
const AUDIO = /\.(mp3|wav|ogg|m4a|aac|opus|webm|mp4)$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|svg|ico|avif)$/i;
const LEAVE = new Set(['sw.js', 'offline.json', 'metadata.json']);
const core = ['./', 'index.html'], images = [], media = [];
const hash = crypto.createHash('sha256');
(function walk(dir) {
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const rel = path.relative(out, full).split(path.sep).join('/');
    if (fs.statSync(full).isDirectory()) {
      if (rel === '3ds') continue;                    // the New 3DS guide: its own page, not part of the app
      walk(full);
      continue;
    }
    if (LEAVE.has(rel)) continue;
    const size = fs.statSync(full).size;
    if (AUDIO.test(name)) media.push([rel, size]);
    else if (IMAGE.test(name) && !/^(icon-|favicon)/.test(rel)) images.push(rel);
    else if (rel !== 'index.html') core.push(rel);
    // the version: every file the app opens with, and the lists themselves
    if (!AUDIO.test(name) && !IMAGE.test(name)) hash.update(rel).update(fs.readFileSync(full));
  }
})(out);
hash.update(JSON.stringify([images, media]));
const version = hash.digest('hex').slice(0, 12);

// 4. sw.js and offline.json
const template = fs.readFileSync(path.join(__dirname, 'sw.template.js'), 'utf8');
const sw = template
  .replace("'__VERSION__'", JSON.stringify(version))
  .replace('__CORE__', JSON.stringify(core))
  .replace('__IMAGES__', JSON.stringify(images))
  .replace('__MEDIA__', JSON.stringify(media));
if (/__(VERSION|CORE|IMAGES|MEDIA)__/.test(sw)) { console.error('sw.template.js: a placeholder was not filled.'); process.exit(1); }
fs.writeFileSync(path.join(out, 'sw.js'), sw);
const bytes = (list) => list.reduce((n, [, b]) => n + b, 0);
fs.writeFileSync(path.join(out, 'offline.json'), JSON.stringify({ version, core: core.length, images: images.length,
  media: media.length, mediaBytes: bytes(media) }));
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
const coreBytes = core.filter((p) => p !== './').reduce((n, p) => n + fs.statSync(path.join(out, p)).size, 0);
const imageBytes = images.reduce((n, p) => n + fs.statSync(path.join(out, p)).size, 0);
console.log(`offline ${version}: core ${core.length} files (${mb(coreBytes)}), images ${images.length} (${mb(imageBytes)}), ` +
  `music and sounds ${media.length} (${mb(bytes(media))})`);
