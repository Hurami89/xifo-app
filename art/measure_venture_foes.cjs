// Compute optical bounds for the portrait, shadow and reticle without editing
// any sprite. Run with Node and sharp after changing an enemy strip.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sharp = require('sharp');

async function measure(file, side) {
  const {data, info} = await sharp(file).ensureAlpha().extractChannel('alpha')
    .raw().toBuffer({resolveWithObject: true});
  // All poses share the first idle frame's foot anchor, including hits.
  assert(info.width === 4 * info.height && info.height % side === 0, file);
  const zoom = info.height / side;
  let l = side, t = side, r = 0, b = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.height; x++) {
      if (data[y * info.width + x] < 32) continue;
      l = Math.min(l, Math.floor(x / zoom));
      t = Math.min(t, Math.floor(y / zoom));
      r = Math.max(r, Math.floor(x / zoom) + 1);
      b = Math.max(b, Math.floor(y / zoom) + 1);
    }
  }
  assert(r > l && b > t, file);
  return {x: (l + r) / 2, y: b, w: r - l, h: b - t};
}

async function main() {
  const bounds = {};
  for (const [type, side] of [['m', 32], ['mt', 40]]) {
    const root = path.join(__dirname, '../assets/ventures', type);
    for (const file of fs.readdirSync(root).filter(f => f.endsWith('.png')).sort()) {
      const key = file.slice(0, -4);
      assert(!Object.hasOwn(bounds, key), file);
      const original = await measure(path.join(root, file), side);
      const detail = path.join(root, 'detail', file);
      const fit = fs.existsSync(detail) ? await measure(detail, side) : original;
      // Keep the original bounds for older add-on installs that lack the detail PNG.
      bounds[key] = Object.keys(original).some(k => fit[k] !== original[k]) ? { ...fit, original } : fit;
    }
  }
  const lines = Object.entries(bounds).map(([key, value]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(value));
  fs.writeFileSync(path.join(__dirname, '../src/ventures/foeMetrics.json'), '{\n' + lines.join(',\n') + '\n}\n');
  console.log(lines.length, 'enemy strips measured');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
