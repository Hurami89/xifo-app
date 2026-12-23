// Exercise the fishing artwork and geometry without starting Expo or an auto-fishing session.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { PNG } = require('pngjs');
const data = require('../src/fishData.json');
const root = path.resolve(__dirname, '..'), src = path.join(root, 'src/fishing');
function load(name, imports = {}) {
  const fileName = path.join(src, name);
  const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
    fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const out = {};
  const resolve = id => id.endsWith('.png') ? path.resolve(src, id) : imports[id] ?? require(id);
  new Function('require', 'exports', js)(resolve, out);
  return out;
}
const { HOOKS } = load('attachments.ts');
const sprites = load('sprites.ts');
const { LAKES } = load('lakes.ts');
const { castPosition, hookPosition, prizePose, sceneryRandom } = load('lineMotion.ts');
const { SWIM_IDS, hasSwimmer, swimCell, Swimmer } = load('swimmers.tsx', {
  './sprites': sprites, 'react-native': { Platform: { OS: 'web' }, Image: 'img', View: 'div' },
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' != ' + b);

test('the swimming, tide, light and tackle sheets match their generators', () => {
  for (const tool of ['make_angler.cjs', 'make_tides.cjs']) {
    execFileSync(process.execPath, [path.join(root, 'art', tool), '--check'], { cwd: root });
  }
});

test('95 zones and 109 catches have art, including both item-class jellyfish', () => {
  assert.equal(data.zones.length, 95);
  for (const zone of data.zones) {
    const lake = LAKES[zone.id];
    assert.ok(lake && fs.existsSync(lake.img) && fs.existsSync(lake.fg), zone.name);
    assert.ok(lake.hz > 0 && lake.hz < 1, zone.name);
  }
  const catches = Object.values(data.fish);
  assert.equal(catches.length, 109);
  const swimming = catches.filter(f => !f.item || f.id === 4443 || f.id === 5447);
  assert.equal(swimming.length, 91);
  assert.deepEqual([...SWIM_IDS].sort((a,b) => a-b), swimming.map(f => f.id).sort((a,b) => a-b));
  for (const {id, name} of catches) {
    assert.equal(hasSwimmer(id), SWIM_IDS.includes(id), name);
    if (hasSwimmer(id)) continue;
    const entry = sprites.FISH_PX[id];
    assert.ok(entry && fs.existsSync(entry.img) && fs.existsSync(entry.shadow), name);
  }
});

test('all eight poses wrap correctly and have matching underwater silhouettes', () => {
  const atlas = PNG.sync.read(fs.readFileSync(path.join(root, 'assets/angler/swimmers.png')));
  const w = 64, h = 32;
  assert.ok(atlas.width <= 2048 && atlas.height <= 2048);
  const seen = new Set();
  for (const id of SWIM_IDS) for (let i = 0; i < 8; i++) {
    const offsets = [false, true].map(shadow => {
      const cycle = i / 8;
      const cell = swimCell(id, cycle, shadow);
      assert.deepEqual(swimCell(id, cycle + 40, shadow), cell);
      assert.deepEqual(swimCell(id, cycle - 1, shadow), cell);
      assert.deepEqual(swimCell(id, cycle + .1249, shadow), cell);
      const {col, row} = cell;
      assert.ok(Number.isInteger(col) && col >= 0 && (col + 1) * w <= atlas.width);
      assert.ok(Number.isInteger(row) && row >= 0 && (row + 1) * h <= atlas.height);
      // Check the screen crop at a fractional scale, not only the integer lookup.
      const node = Swimmer({fishId:id, x:100, y:60, w:27, h:13.5, P:1.25, cycle, flip:true, shadow});
      const box = node.props.style, img = node.props.children.props;
      assert.equal(img.source, path.join(root, 'assets/angler/swimmers.png'));
      assert.equal(img.style.width, atlas.width / w * box.width);
      assert.equal(img.style.height, atlas.height / h * box.height);
      assert.equal(img.style.left, -col * box.width);
      assert.equal(img.style.top, -row * box.height);
      const offset = row * h * atlas.width + col * w;
      assert.ok(!seen.has(offset), 'reused cell for ' + id);
      const [x,y]=HOOKS[id].slice(2*i,2*i+2);
      const a=atlas.data[(offset+y*atlas.width+x)*4+3];
      assert.ok(a>=172, 'line misses visible art for '+id+' frame '+i);
      for(const flip of [true,false]){
        const p=hookPosition({x:0,y:0},w,h,cycle,90,flip,HOOKS[id]);
        near(p.x,h/2-y-.5);
        near(p.y,(x+.5-w/2)*(flip?-1:1));
      }
      seen.add(offset);
      return offset;
    });
    let visible = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y * atlas.width + x) * 4 + 3;
      const alpha = atlas.data[offsets[0] * 4 + p];
      if (alpha !== atlas.data[offsets[1] * 4 + p]) assert.fail('shadow mismatch on ' + id + ' frame ' + i);
      if (alpha) visible++;
    }
    assert.ok(visible > 0 && visible < w * h);
  }
  assert.equal(seen.size, 1456);
});

test('salvage uses its own sprite and shadow, unknown IDs use the default carp', () => {
  const salvage = Object.values(data.fish).filter(f => !hasSwimmer(f.id));
  for (const id of [...salvage.map(f => f.id), -1]) for (const shadow of [false, true]) {
    assert.equal(swimCell(id, .5, shadow), null);
    const node = Swimmer({fishId:id, x:100, y:60, w:32, h:16, P:1.25, cycle:.5, flip:false, shadow});
    const image = node.props.children.props;
    assert.equal(image.source, sprites.FISH_PX[id === -1 ? 4401 : id][shadow ? 'shadow' : 'img']);
    assert.equal(image.style.width, 40);
    assert.equal(image.style.height, 20);
    assert.equal(image.fadeDuration, 0);
  }
});

test('the float leaves the tip smoothly, follows an arc and stops at the water', () => {
  for (const [tip, water] of [[{x:202,y:25}, {x:62,y:80}], [{x:113,y:21}, {x:197,y:98}]]) {
    const cast = progress => castPosition(progress, tip, water);
    assert.deepEqual(cast(-1), cast(0));
    assert.deepEqual(cast(2), cast(1));
    near(cast(1).x, water.x);
    near(cast(1).y, water.y);
    near(cast(.38).x, tip.x - 3);
    near(cast(.38).y, tip.y + 11);
    assert.ok(cast(.69).y < (cast(.38).y + water.y) / 2);
    let last = cast(0);
    for (let j = 1; j <= 200; j++) {
      const p = cast(j / 200);
      assert.ok(p.x >= 0 && p.x <= 240 && p.y >= 0 && p.y <= 126);
      assert.ok(Math.hypot(p.x-last.x, p.y-last.y) < 3);
      last = p;
    }
  }
});

test('the hook stays on the rotating mouth or salvage top, reduced motion settles instantly', () => {
  const start = {x:90, y:86};
  for (const item of [false,true]) for (const large of [false,true]) for (const fisher of [false,true]) {
    const pose = (age, still = false) => prizePose(age, start, item, large, fisher, still);
    assert.deepEqual(pose(-1), pose(0));
    assert.deepEqual(pose(0,true), pose(5,true));
    assert.equal(pose(0,true).cycle, 0);
    assert.ok(pose(.5).y < Math.min(start.y, pose(1).y));
    for (let j = 0; j <= 108; j++) {
      const p = pose(j / 30), angle = p.angle * Math.PI / 180;
      const x = p.anchor.x - p.x, y = p.anchor.y - p.y;
      near(x * Math.cos(angle) + y * Math.sin(angle), item ? 0 : -p.w * .43);
      near(y * Math.cos(angle) - x * Math.sin(angle), item ? -p.h * .39 : 0);
      assert.equal(p.h * 2, p.w);
      if (item) assert.equal(p.cycle, 0);
    }
  }
});

test('each zone has a reproducible, independent scenery sequence', () => {
  const sample = zone => {
    const rand = sceneryRandom(zone);
    return Array.from({length:64}, () => rand(3, 7));
  };
  const first = sample(100);
  assert.ok(first.every(x => x >= 3 && x < 7));
  assert.notDeepEqual(first, sample(101));
  assert.deepEqual(first, sample(100));
});
