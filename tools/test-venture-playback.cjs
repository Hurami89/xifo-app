// Exercise the external stores through the hook's subscription contract. No device or timers needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

test('visible camps share one clock, pause offscreen and respect system reduced motion', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/ventures/playback.ts'), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const cleanups = [];
  const timers = new Set();
  const handlers = new Set();
  let now = 1000;
  let frames = 0;
  const react = { useSyncExternalStore(subscribe, read) {
    cleanups.push(subscribe(() => { frames++; }));
    return read();
  } };
  const native = { AccessibilityInfo: {
    addEventListener(name, fn) {
      assert.equal(name, 'reduceMotionChanged');
      handlers.add(fn);
      return { remove: () => handlers.delete(fn) };
    },
    isReduceMotionEnabled: async () => false,
  } };
  const mod = {};
  const stop = () => { while (cleanups.length) cleanups.pop()(); };
  new Function('exports', 'require', 'setInterval', 'clearInterval', 'Date', js)(
    mod, id => id === 'react' ? react : native,
    (fn, ms) => { assert.equal(ms, 1000 / 15); timers.add(fn); return fn; },
    fn => timers.delete(fn), { now: () => now });
  assert.equal(mod.usePlayback(true).running, false);
  await Promise.resolve();
  stop();
  for (let i = 0; i < 5; i++) assert.equal(mod.usePlayback(true).running, true);
  assert.equal(timers.size, 1);
  assert.equal(handlers.size, 1);
  frames = 0;
  now += 70;
  timers.forEach(fn => fn());
  assert.equal(frames, 5);
  stop();
  assert.equal(handlers.size, 0);
  assert.equal(timers.size, 0);
  assert.equal(mod.usePlayback(false).running, false);
  assert.equal(timers.size, 0);
  assert.equal(handlers.size, 0);
  stop();
  assert.equal(mod.usePlayback(true).time, 0.07);
  handlers.forEach(fn => fn(true));
  await Promise.resolve();
  assert.equal(mod.usePlayback(true).reduced, true);
  stop();
  assert.equal(timers.size, 0);
});
