// node --test tools/test-venture-visuals.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const base = path.resolve(__dirname, '../src/ventures');
const metrics = require('../src/ventures/foeMetrics.json');

// Use the same static Metro imports, with the path as each image's identity.
function load(name) {
  const {outputText} = ts.transpileModule(fs.readFileSync(path.join(base, name + '.ts'), 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true},
  });
  const out = {};
  new Function('exports', 'require', outputText)(out, ref => ref.endsWith('.png') ? path.resolve(base, ref)
    : ref.endsWith('.json') ? require(path.resolve(base, ref)) : load(ref));
  return out;
}
const art = load('art');
const {GEN_SHEET, GEN_FW, GEN_FH, GEN_COLS, GEN_FROWS} = load('gen_art');
const {opponent, jobNames, jobColor} = load('visuals');

test('all 22 jobs have their own 8 race sheets and portrait labels', () => {
  assert.equal(Object.keys(GEN_SHEET).length, 22);
  const images = new Set();
  for (const [job, sheets] of Object.entries(GEN_SHEET)) {
    assert.ok(jobNames[job] && jobColor[job]);
    assert.equal(sheets.length, 8);
    sheets.forEach((file, i) => {
      assert.equal(path.basename(file), job + '_' + (i + 1) + '.png');
      const bytes = fs.readFileSync(file);
      assert.equal(bytes.readUInt32BE(16), GEN_FW * GEN_COLS * 3, file);
      assert.equal(bytes.readUInt32BE(20), GEN_FH * GEN_FROWS * 3, file);
      images.add(file);
    });
  }
  assert.equal(images.size, 176);
});

test('each portrait has detailed and original strips and an in-frame foot anchor', () => {
  for (const [assets, side] of [[art.MOBT, art.MOBT_W], [art.MOBS, art.MOB_W]]) {
    for (const [id, file] of Object.entries(assets)) {
      const fit = metrics[id];
      assert.ok(fs.existsSync(file) && fit, id);
      assert.equal(path.basename(path.dirname(file)), 'detail', id);
      assert.ok(fs.existsSync(path.resolve(path.dirname(file), '..', path.basename(file))), id);
      assert.ok(fit.w > 0 && fit.h > 0 && fit.x >= fit.w / 2 && fit.x + fit.w / 2 <= side, id);
      assert.ok(fit.y <= side && fit.y >= fit.h, id);
      if (fit.original) {
        assert.equal(fit.y, fit.original.y, id + ' foot moved');
        assert.ok(Math.abs(fit.x - fit.original.x) <= 0.5, id + ' center moved');
      }
      const mob = assets === art.MOBT ? {name: id, look: 'slime'} : {name: '', look: id};
      assert.equal(opponent(mob, '').src, file);
    }
  }
  assert.equal(Object.keys(metrics).length, Object.keys(art.MOBS).length + Object.keys(art.MOBT).length);
});

test('keep the per-camp exceptions and the existing Mamool Ja family fallback', () => {
  const crab = {name: 'Robber Crab', look: 'crab'};
  assert.equal(opponent(crab, 'ssg').src, art.MOBT.Robber_Crab_SSG);
  assert.equal(opponent(crab, 'kuftal').src, art.MOBT.Robber_Crab);
  assert.equal(opponent({name: 'Wingrats', look: 'bat'}, 'garlaige').src, art.MOBT.Citadel_Bats);
  for (const name of ['Mamool Ja Bounder', 'Mamool Ja Zenist']) {
    assert.equal(opponent({name, look: 'mamool'}, '').src, art.MOBS.mamool);
  }
  assert.equal(opponent({name: 'Unknown', look: 'unknown'}, '').src, art.MOBS.slime);
});
