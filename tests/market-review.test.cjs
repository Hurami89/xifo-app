// Drive the real Market controls with local launcher snapshots. No network or storage.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), ts = require('typescript');
const React = require('react');
const fileName = path.resolve(__dirname, '../src/MarketScreen.tsx');
const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
  fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

function screen(side = 'ah') {
  const requests = [], elements = new Map();
  let slots, index, id = 0, refreshed = 0;
  function useState(value) {
    const i = index++, local = slots;
    if (!(i in local)) local[i] = typeof value === 'function' ? value() : value;
    return [local[i], next => { local[i] = typeof next === 'function' ? next(local[i]) : next; }];
  }
  function useLayoutEffect(run, deps) {
    const i = index++, old = slots[i];
    if (old && old.deps.every((v, k) => Object.is(deps[k], v))) return;
    old?.cleanup?.();
    slots[i] = { deps, cleanup: run() };
  }
  const modules = {
    react: { ...React, useState, useRef: value => useState({ current: value })[0],
      useLayoutEffect, useEffect: () => {}, useMemo: f => f() },
    'react-native': { Platform: { OS: 'web' }, StyleSheet: { create: x => x }, View: 'View', ScrollView: 'Scroll', Pressable: 'Pressable' },
    './ui': { C: { btnGrad: [] }, F: {}, T: 'Text', Btn: 'Btn', Field: 'Field', Seg: 'Seg', Icon: 'Icon', Win: 'Win' },
    './armory': { newId: () => 'id' + ++id, sendReport: r => new Promise(resolve => requests.push({ r, resolve })) },
    './store': { LINKS: {} }, './MeScreen': { ItemIcon: 'ItemIcon' }, './crafting/engine': { itemName: () => 'Fire Crystal' },
  };
  const market = {};
  new Function('require', 'exports', js)(name => modules[name] ?? require(name), market);
  const props = {
    side, paired: true, selectedName: 'Lyra', select: () => {}, reload: () => { ++refreshed; },
    cards: [{ name: 'Lyra', gil: 3000, bags: side === 'bags' ? [{ bag: 'XITrove', items: [[4096, 24, 'Fire Crystal']] }] : [] }],
    market: { at: 100, on: [[4096, 0, 120, 20]], sold: [[4096, 1, 1200, 1]], mine: [], sales: [],
      news: [], items: { 4096: [12, 1] }, names: { 4096: 'Fire Crystal' }, fees: {} },
    pending: [],
  };

  function draw() {
    const buttons = {}, fields = {}, segments = [], labels = [];
    function visit(children, parent) {
      React.Children.forEach(children, (node, pos) => {
        if (!React.isValidElement(node)) {
          if (node != null) labels.push(String(node));
          return;
        }
        const { type, props: p } = node;
        const key = parent + '/' + (node.key ?? pos);
        if (typeof type === 'function') {
          const slot = key + ':' + type.name;
          if (!elements.has(slot)) elements.set(slot, []);
          slots = elements.get(slot); index = 0;
          visit(type(p), slot);
          return;
        }
        if (type === 'Btn' || type === 'Pressable') buttons[p.label || p.accessibilityLabel] = p;
        if (type === 'Field') fields[p.accessibilityLabel] = p;
        if (type === 'Seg') segments.push(p);
        visit(p.children, key);
      });
    }
    visit(React.createElement(market.default, props), '');
    return { buttons, fields, segments, labels, refreshed };
  }
  const tap = label => {
    const btn = draw().buttons[label];
    assert.ok(btn && !btn.disabled, 'expected enabled ' + label);
    return btn.onPress();
  };
  return { market, props, requests, draw, tap };
}

test('Market edits and reviews a purchase before a single report, including pending balances', async () => {
  const { tap, draw, requests, props, market } = screen();
  assert.equal(market.priceOf('1,200'), 1200);
  for (const val of ['0', '1.20', '-120', '1000000000']) assert.equal(market.priceOf(val), 0);
  props.pending.push({ id: 'x', char: 'Lyra', market: { buys: [{ price: 300, count: 1 }], sells: [] } });
  tap('Fire Crystal, from 120 gil');
  assert.equal(draw().buttons['Decrease quantity'].disabled, true);
  tap('Increase quantity');
  assert.ok(draw().labels.includes('240 gil'));
  tap('Review order');
  assert.equal(requests.length, 0);
  assert.ok(draw().labels.includes('2,460 gil'));
  tap('Edit order');
  draw().fields['Maximum gil per item'].onChangeText('1500');
  assert.equal(draw().buttons['Review order'].disabled, true);
  draw().fields['Maximum gil per item'].onChangeText('180');
  tap('Review order');
  const confirm = draw().buttons['Confirm purchase'].onPress;
  const first = confirm();
  await confirm();
  assert.equal(requests.length, 1);
  assert.equal(draw().buttons['Sending…'].disabled, true);
  assert.deepEqual(requests[0].r.market, { buys: [{ item: 4096, stack: 0, price: 180, count: 2, name: 'Fire Crystal' }], sells: [] });
  requests[0].resolve({ offline: true });
  await first;
  const retry = tap('Confirm purchase');
  assert.deepEqual(requests[1].r, requests[0].r);
  requests[1].resolve({ ok: true });
  await retry;
  assert.equal(draw().refreshed, 1);
});

test('A refreshed auction invalidates both visible and previously captured confirmations', async () => {
  const { tap, draw, props, requests } = screen();
  tap('Fire Crystal, from 120 gil');
  for (let i = 1; i < 12; ++i) tap('Increase quantity');
  assert.ok(draw().buttons['Increase quantity'].disabled);
  tap('Review order');
  const previous = draw().buttons['Confirm purchase'].onPress;
  props.market = { ...props.market, at: 101, on: [[4096, 0, 120, 2]] };
  assert.ok(draw().buttons['Confirm purchase'].disabled);
  await previous();
  assert.equal(requests.length, 0);
  tap('Edit order');
  assert.ok(draw().labels.includes('240 gil'));
});

test('Selling two XITrove stacks reviews the real fee and keeps the bag and stack flag', async () => {
  const { tap, draw, requests } = screen('bags');
  tap('Fire Crystal, 24');
  draw().segments.find(s => s.items[1]?.label === 'Stack of 12').onChange('1');
  tap('Increase quantity');
  assert.ok(draw().buttons['Increase quantity'].disabled);
  tap('Review listing');
  assert.equal(requests.length, 0);
  assert.ok(draw().labels.includes('20 gil'));
  assert.ok(draw().labels.includes('2,980 gil'));
  const sent = tap('Confirm listing');
  assert.deepEqual(requests[0].r.market, { buys: [], sells: [
    { item: 4096, stack: 1, price: 1200, count: 2, name: 'Fire Crystal', bag: 'XITrove' },
  ] });
  requests[0].resolve({ ok: true });
  await sent;
  assert.equal(draw().refreshed, 1);
});
