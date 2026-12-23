// Exercise the same catalogue and paging function the phone renders. No save or network access.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(name, modules) {
  const fileName = path.join(__dirname, '..', 'src', name);
  const { outputText } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
    fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const exports = {};
  new Function('require', 'exports', outputText)(id => modules[id] ?? {}, exports);
  return exports;
}
const E = load('crafting/engine.ts', { './data.json': require('../src/crafting/data.json') });
const { recipePage, displayOdds, nextSell, sellLabel } = load('CraftScreen.tsx', {
  './crafting/engine': E, './ui': { C: {}, F: {} }, 'react-native': { StyleSheet: { create: s => s } },
});

function browse(craft, tags, mine, all, desynth, find) {
  const read = index => recipePage(craft, tags, mine, all, desynth, find, index);
  const { total, pages } = read(0);
  const result = [];
  for (let index = 0; index < pages; index++) {
    const { page, rows, first, end } = read(index);
    assert.equal(page, index);
    assert.equal(first, total ? result.length + 1 : 0);
    assert.ok(rows.length <= 30);
    result.push(...rows);
    assert.equal(end, result.length);
  }
  assert.equal(result.length, total);
  assert.equal(read(-1).page, 0);
  assert.equal(read(pages + 1).page, pages - 1);
  return result.map(r => r.id);
}

test('every synthesis and desynthesis recipe remains reachable in catalogue order', () => {
  const tags = E.TAGS.map((_, i) => i);
  for (const desynth of [false, true]) {
    const source = desynth ? E.DESYNTHS : E.RECIPES;
    E.CRAFTS.forEach((_, craft) => {
      const ids = browse(craft, tags, 0, true, desynth, '');
      assert.deepEqual(ids, source.filter(r => r.craft === craft).map(r => r.id));
      if (!desynth) assert.ok(ids.length > 150);
    });
  }
});

test('era and skill gates apply before paging, including an empty result', () => {
  E.CRAFTS.forEach((_, craft) => {
    const expected = E.RECIPES.filter(r => r.tag === 0 && r.craft === craft && r.level >= 30 && r.level <= 50);
    assert.deepEqual(browse(craft, [0], 35, false, false, '  '), expected.map(r => r.id));
  });
  assert.deepEqual(browse(0, [0], 0, true, false, 'no such recipe'), []);
});

test('typed names search all levels while respecting craft and era', () => {
  const target = E.RECIPES.find(r => r.tag === 0 && r.level > 15);
  const ids = browse(target.craft, [0], 0, false, false, '  ' + target.name.toUpperCase() + ' ');
  assert.ok(ids.includes(target.id));
  for (const id of ids) {
    assert.equal(E.RECIPE[id].craft, target.craft);
    assert.equal(E.RECIPE[id].tag, 0);
  }
});

test('displayed chances are valid even with multiple impossible subcrafts', () => {
  const skills = { skill: E.CRAFTS.map(() => 0), rank: E.CRAFTS.map(() => 0) };
  for (const r of [...E.RECIPES, ...E.DESYNTHS]) {
    const { success } = displayOdds(r, skills, E.DEFAULT_WORLD);
    assert.ok(success >= 0 && success <= 100, r.name);
    if (!E.skillOk(r, skills)) assert.equal(success, 0, r.name);
  }
  const r = { ...E.RECIPES[0], skills: [[0, 11]] };
  assert.equal(displayOdds(r, skills, E.DEFAULT_WORLD).success, 0);
  assert.equal(displayOdds(r, { ...skills, ring: [true] }, E.DEFAULT_WORLD).success, 1);
});

test('Sell results cycles off, NPC, auction house keeping +1, auction house everything', () => {
  const seen = [];
  let state = [null, false];
  for (let i = 0; i < 4; i++) { seen.push(sellLabel(...state)); state = nextSell(state[0], state[1], true); }
  assert.deepEqual(seen, ['off', 'to an NPC, +1 kept', 'auction house, +1 kept', 'auction house, everything']);
  assert.deepEqual(state, [null, false]);
  // no auction house (hardcore): off and NPC only, never "everything"
  assert.deepEqual(nextSell(null, false, false), ['npc', false]);
  assert.deepEqual(nextSell('npc', false, false), [null, false]);
  assert.deepEqual(nextSell('ah', true, false), [null, false]);
});

test('a +1 result is kept unless the player chose to sell everything', () => {
  const r = E.RECIPES.find((x) => !x.desynth && !x.ki && x.results.length > 1 && x.results[1] !== x.results[0]
    && x.results.slice(1).every((id) => id !== x.results[0]) && x.results.slice(1).every((id) => E.sellPriceOf(id, E.DEFAULT_WORLD, 'ah') > 0)
    && E.DEFAULT_WORLD.tags.includes(x.tag));
  assert.ok(r, 'a recipe whose HQ results are other items');
  const run = (sellPrized) => {
    const bags = {};
    for (const id of [...r.ingredients, r.crystal]) bags[id] = (bags[id] || 0) + 1;
    const x = { world: E.DEFAULT_WORLD, skills: { skill: Array(8).fill(1100), rank: Array(8).fill(10) }, keys: [], bags, gil: 0,
      bench: E.freshBench(), rebuy: false, keep: false, sellTo: 'ah', sellPrized };
    const step = E.craftOnce(r, x, () => 0);       // every roll succeeds: an HQ
    assert.ok(step.ok && step.outcome !== 'nq' && step.item !== r.results[0], 'an HQ that is another item');
    return { step, x };
  };
  const kept = run(false);
  assert.equal(kept.step.sold, 0);
  assert.equal(kept.x.bench.made[kept.step.item], kept.step.qty);
  const sold = run(true);
  assert.ok(sold.step.sold > 0);
  assert.equal(sold.x.gil, sold.step.sold);
  assert.equal(sold.x.bench.made[sold.step.item] || 0, 0);
});
