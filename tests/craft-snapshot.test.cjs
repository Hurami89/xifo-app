// Project the same reports as launcher_armory.apply_craft without opening a game.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/CraftScreen.tsx'), 'utf8');
const start = source.indexOf('  const sessionOf = useCallback');
const end = source.indexOf('  const now = sessionOf(save);', start);
assert.ok(start > 0 && end > start);
const js = ts.transpileModule(source.slice(start, end) + '\nreturn sessionOf(save);', {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

function project({ skill = 70, rank = 6, gil = 5650, pending = [], retry, bench = {}, bait = 0 } = {}) {
  const card = { craft: { bags: [], keys: [] }, crafts: { Cooking: { skill, rank } }, gil };
  const ctx = {
    useCallback: f => f, card, E: { CRAFTS: ['Cooking'] }, gear: {}, world: {}, fishGil: bait,
    pendingFor: pending, outbox: retry, save: { bench: { skill: [0], earned: 0, gil: 0, used: {}, ...bench } },
  };
  return new Function(...Object.keys(ctx), js)(...Object.values(ctx));
}
const report = (points, earned = 0, gil = 0) => ({ gil, craft: { used: [], skills: { Cooking: points }, earned, gil } });

test('a Craftsman at 70 cannot project 80, even with an earlier batch still listed', () => {
  assert.equal(project({ pending: [report(100, 650)] }).skills.skill[0], 700);
  assert.equal(project({ skill: 69, retry: report(20) }).skills.skill[0], 700);
  assert.equal(project({ skill: 69, bench: { skill: [20] } }).skills.skill[0], 700);
  assert.equal(project({ rank: 7, pending: [report(100)] }).skills.skill[0], 800);
});

test('rank changes preserve higher earned skill, losses stop at zero, and each batch has its own cap', () => {
  assert.equal(project({ skill: 75, pending: [report(12)] }).skills.skill[0], 750);
  assert.equal(project({ skill: 69, pending: [report(20), report(-5)] }).skills.skill[0], 695);
  assert.equal(project({ skill: 1, pending: [report(-20)] }).skills.skill[0], 0);
});

test('the same 650 gil sale is projected before PLAY and absent from the queue after the card sync', () => {
  const before = project({ skill: 60, gil: 5000, pending: [report(100, 650)] });
  const after = project();
  assert.deepEqual([before.skills.skill[0], before.gil], [700, 5650]);
  assert.deepEqual([after.skills.skill[0], after.gil], [700, 5650]);
});

test('sale proceeds obey the gil ceiling before spending, including a local batch and fishing costs', () => {
  const nearLimit = project({ gil: 999999998, pending: [report(0, 80, 50)], retry: report(0, 5, 10),
    bench: { earned: 1, gil: 2 }, bait: 4 });
  assert.equal(nearLimit.gil, 999999939);
  assert.equal(project({ gil: 20, pending: [report(0, 0, 25), report(0, 30)] }).gil, 30);
  assert.equal(project({ gil: 20, pending: [{ gil: 10 }] }).gil, 10);
});
