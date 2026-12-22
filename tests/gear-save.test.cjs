// Exercise the GearGrid buttons and polling snapshots without a phone or a live account.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const file = path.resolve(__dirname, '../src/GearEdit.tsx');
const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
} }).outputText;

function grid(who) {
  const cells = [], requests = [], exports = {};
  let cursor, effects, buttons, icons, time = 10000;
  let view = { char: { name: 'Demo' }, waiting: [], results: [], items: { 11: [1, 'Sword'], 22: [1, 'Shield'] } };
  let wearer = { name: 'Naji', who, worn: { 0: 10, 1: 20 }, opts: { 0: [11], 1: [22] } };
  function useState(initial) {
    const i = cursor++;
    if (!(i in cells)) cells[i] = initial;
    return [cells[i], x => { cells[i] = typeof x === 'function' ? x(cells[i]) : x; }];
  }
  function useEffect(fn, deps) {
    const old = cells[cursor];
    cells[cursor++] = deps;
    if (!old || deps.some((x, i) => x !== old[i])) effects.push(fn);
  }
  function jsx(_, p) {
    if (p.onPress && !p.disabled) buttons[p.label || p.accessibilityLabel] = p.onPress;
  }
  async function gearWish(char, mate, slot, item) {
    const wish = { id: 100 + requests.length, char, who: mate, slot, item };
    requests.push(wish);
    view = { ...view, waiting: [...view.waiting.filter(x => x.slot !== slot), wish] };
    return view;
  }
  const modules = { 'react/jsx-runtime': { jsx, jsxs: jsx }, react: { useState, useEffect },
    'react-native': { StyleSheet: { create: s => s } }, './ui': { C: {}, F: {} }, './armory': { gearWish } };
  new Function('require', 'exports', 'Date', js)(id => modules[id], exports, { now: () => time });
  function draw() {
    do {
      cursor = 0; effects = []; buttons = {}; icons = [];
      exports.GearGrid({ char: 'Demo', who: wearer, view, onView: v => { view = v; }, icon: id => icons.push(id) });
      effects.forEach(fn => fn());
    } while (effects.length);
    return icons.slice(0, 2);
  }
  return {
    requests, press(label) { draw(); return buttons[label](); },
    poll(snapshot = {}, worn = wearer.worn, elapsed = 20000) {
      time += elapsed;
      view = { ...view, waiting: [], ...snapshot };
      wearer = { ...wearer, worn };
      return draw();
    },
  };
}

for (const who of [0, 2]) test('Multi-slot Save stays visible between relay pickup and the next game sheet, who ' + who, async () => {
  const g = grid(who);
  g.press('Main: Item 10. Change'); g.press('Wear Sword');
  g.press('Sub: Item 20. Change'); g.press('Take off');
  assert.equal(g.requests.length, 0);
  await g.press('Save');
  assert.deepEqual(g.requests.map(w => [w.who, w.slot, w.item]), [[who, 0, 11], [who, 1, 0]]);
  assert.deepEqual(g.poll({ waiting: g.requests }), [11, undefined]);
  assert.deepEqual(g.poll(), [11, undefined]);  // launcher took both, game still reports the old gear
  assert.deepEqual(g.poll({}, { 0: 11 }), [11, undefined]);
  assert.deepEqual(g.poll({}, { 0: 10, 1: 20 }), [10, 20]); // later manual change
});

test('A stale failure cannot undo a retry, a fresh game failure or a newer wish clears the placeholder', async () => {
  const g = grid(2);
  const old = { who: 2, slot: 0, item: 11, id: 1, ok: false };
  g.poll({ results: [old] });
  g.press('Main: Item 10. Change'); g.press('Wear Sword'); await g.press('Save');
  assert.deepEqual(g.poll(), [11, 20]);
  assert.deepEqual(g.poll({ results: [old, { ...old, id: 2 }] }), [10, 20]);
  g.press('Sub: Item 20. Change'); g.press('Wear Shield'); await g.press('Save');
  assert.deepEqual(g.poll({ waiting: [{ who: 2, slot: 1, item: 0, id: 200 }] }), [10, undefined]);
  assert.deepEqual(g.poll(), [10, 20]);
});

test('The placeholder expires after five minutes without a new game sheet', async () => {
  const g = grid(0);
  g.press('Main: Item 10. Change'); g.press('Wear Sword'); await g.press('Save');
  assert.deepEqual(g.poll(), [11, 20]);
  assert.deepEqual(g.poll({}, undefined, 280000), [10, 20]);
});

test('A poll started before Save cannot restore an older queued item', async () => {
  const exports = {};
  let finish, current;
  const pending = new Promise(resolve => { finish = resolve; });
  const modules = {
    react: { useState: () => [null, v => { current = v; }], useRef: v => ({ current: v }),
      useCallback: fn => fn, useEffect: fn => fn() },
    'react-native': { StyleSheet: { create: s => s } }, './ui': { C: {}, F: {} },
    './armory': { gearGet: () => pending },
  };
  new Function('require', 'exports', 'setInterval', js)(id => modules[id], exports, () => 1);
  const gear = exports.useGear('Demo');
  const saved = { char: { name: 'Demo' }, waiting: [{ id: 2, who: 0, slot: 0, item: 11 }] };
  gear.setView(saved);
  finish({ char: { name: 'Demo' }, waiting: [{ id: 1, who: 0, slot: 0, item: 10 }] });
  await pending;
  assert.equal(current, saved);
});
