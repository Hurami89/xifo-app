const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const fileName = path.resolve(__dirname, '../src/crafting/Scene.tsx');
const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
  fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const scene = {};
new Function('require', 'exports', js)(id => id === 'react-native'
  ? { Platform: { OS: 'web' }, StyleSheet: { create: s => s } } : {}, scene);
const pose = (t, reduced = false) => scene.workshopPose(t, 30, 5, reduced);

test('the final three seconds collect the sparks and end with a white crystal', () => {
  assert.deepEqual(pose(-1), pose(0));
  assert.equal(pose(26).hot > 0, true);
  assert.equal(pose(26).gather, 0);
  assert.equal(pose(27).pose, 'wow');
  assert.equal(pose(28.5).gather, 0.5);
  assert.equal(pose(30).gather, 1);
  assert.equal(pose(30).hot, 1);
  assert.deepEqual(pose(90), pose(30));
});

test('each frame advances smoothly and reduced motion keeps a stationary single-color crystal', () => {
  let last = 0;
  for (let i = 0; i <= 450; i++) {
    const a = pose(i / 15);
    assert.ok(a.turns >= last && a.turns - last < 0.1);
    assert.ok(a.other >= 0 && a.other <= 7 && a.other !== 5);
    last = a.turns;
    const still = pose(i / 15, true);
    assert.deepEqual([still.bob, still.pulse, still.blend], [0, 1, 0]);
    assert.equal(still.k, a.k);
  }
});
