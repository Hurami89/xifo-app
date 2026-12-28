// Checks of Craftzilla's rules (src/crafting/engine.ts) against the server's numbers (synthutils.cpp).
//   node scripts/test-crafting.js
// The engine is transpiled to a temporary folder and run as it is; nothing here is a copy of its rules.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'craft-'));
const src = fs.readFileSync(path.join(root, 'src/crafting/engine.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, resolveJsonModule: true } }).outputText;
fs.writeFileSync(path.join(tmp, 'engine.js'), js);
fs.copyFileSync(path.join(root, 'src/crafting/data.json'), path.join(tmp, 'data.json'));
const E = require(path.join(tmp, 'engine.js'));

let checks = 0;
const ok = (cond, what) => { checks += 1; if (!cond) { console.error('FAILED: ' + what); process.exitCode = 1; } };
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
// a small seeded generator, so a failing run can be repeated
const seeded = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const world = (over = {}) => ({ ...E.DEFAULT_WORLD, ...over });
const skills = (v = 0, rank = 10) => ({ skill: Array(8).fill(v), rank: Array(8).fill(rank) });
const fake = (levels, extra = {}) => ({ id: 1, ki: 0, skills: levels, crystal: 4096, ingredients: [640, 640], results: [649, 650, 650, 650],
  qty: [1, 1, 1, 1], tag: 0, craft: levels[0][0], level: levels[0][1], name: 'Test', ...extra });

// ---- the data
ok(E.RECIPES.length > 2500, 'recipes loaded');
ok(E.RECIPES.every((r) => r.ingredients.length >= 1 && r.ingredients.length <= 8 && E.ITEMS[r.crystal] && r.results.length === 4), 'every recipe is whole');
ok(E.RECIPES.every((r) => r.ingredients.every((i) => E.ITEMS[i]) && E.ITEMS[r.results[0]]), 'every item of every recipe is known');
ok(E.RECIPES.every((r) => r.crystal >= 4096 && r.crystal <= 4103), 'plain crystals only in the recipes');
ok(E.elementOf(4096) === 0 && E.elementOf(4103) === 7 && E.elementOf(4238) === 0 && E.elementOf(4245) === 7, 'crystal elements');
const bronze = E.RECIPES.find((r) => r.name === 'Bronze Ingot' && r.ingredients.length === 4);
ok(bronze && bronze.craft === 1 && bronze.crystal === 4096, 'Bronze Ingot is a Smithing recipe on a Fire Crystal');

// ---- success, as synthutils.cpp: 95% at or under the skill, -5 a level to 3 over, then 70, 60...
ok(E.successRate(0) === 95 && E.successRate(-40) === 95, 'at or under the skill: 95');
ok(E.successRate(1) === 90 && E.successRate(3) === 80 && E.successRate(4) === 70 && E.successRate(10) === 10 && E.successRate(11) === 0, 'above the skill');
ok(E.hqTier(1) === 0 && E.hqTier(0) === 1 && E.hqTier(-10) === 1 && E.hqTier(-11) === 2 && E.hqTier(-30) === 2 && E.hqTier(-31) === 3
  && E.hqTier(-50) === 3 && E.hqTier(-51) === 4, 'HQ tiers');
ok(E.hqChance(1, world()) === 1.5625 && E.hqChance(2, world()) === 6.25 && E.hqChance(3, world()) === 25 && E.hqChance(4, world()) === 50, 'HQ chances');
ok(E.hqChance(4, world({ hq: 3 })) === 80 && E.hqChance(2, world({ hq: 2 })) === 12.5, 'HQ rate and its 80% ceiling');
ok(E.skillOk(fake([[1, 20]]), skills(50)) && !E.skillOk(fake([[1, 20]]), skills(49)), 'no more than 15 levels above the skill');

// ---- rolls: many crafts, compared with the chances above
const many = (r, s, w, n, seed) => {
  const rng = seeded(seed), tally = { fail: 0, nq: 0, hq1: 0, hq2: 0, hq3: 0 };
  for (let i = 0; i < n; i++) tally[E.rollSynth(r, s, w, rng).outcome] += 1;
  return tally;
};
let t = many(fake([[1, 20]]), skills(200), world(), 200000, 1);
near(t.fail / 200000, 0.05, 0.004, 'breaks at the cap');
near(t.hq1 / 200000, 0.95 * 0.015625, 0.002, 'tier 1 HQ');
ok(t.hq2 === 0 && t.hq3 === 0, 'tier 1 never goes above HQ1');
t = many(fake([[1, 20]]), skills(350), world(), 200000, 2);       // 15 over: tier 2
near((t.hq1 + t.hq2) / 200000, 0.95 * 0.0625, 0.003, 'tier 2 HQ');
near(t.hq2 / (t.hq1 + t.hq2), 0.25, 0.02, 'tier 2: a quarter of them HQ2');
ok(t.hq3 === 0, 'tier 2 never reaches HQ3');
t = many(fake([[1, 20]]), skills(800), world(), 200000, 3);       // 60 over: tier 4
near((t.hq1 + t.hq2 + t.hq3) / 200000, 0.95 * 0.5, 0.005, 'tier 4 HQ');
near(t.hq3 / (t.hq1 + t.hq2 + t.hq3), 0.0625, 0.006, 'tier 4: one in sixteen HQ3');
t = many(fake([[1, 20]]), skills(170), world(), 100000, 4);       // 3 under
near(t.fail / 100000, 0.20, 0.005, 'three levels under: 80%');
ok(t.hq1 + t.hq2 + t.hq3 === 0, 'no HQ above the skill');
t = many(fake([[1, 20], [2, 10]]), skills(200), world(), 200000, 5);
near(t.fail / 200000, 1 - 0.95 * 0.95, 0.004, 'a break check per craft involved');
ok(E.rollSynth(fake([[1, 20], [0, 5]]), { skill: [0, 200, 0, 0, 0, 0, 0, 0], rank: Array(8).fill(10) }, world(), () => 0.999).failCraft === 0, 'the failing craft is the first that breaks');

// ---- breaks lose about half the materials; some always, some never
let lost = 0;
const rng5 = seeded(6);
for (let i = 0; i < 20000; i++) lost += E.rollLoss(fake([[1, 1]]), rng5).length;
near(lost / 40000, 0.5, 0.01, 'half of the materials are lost in a break');
ok(E.rollLoss(fake([[1, 1]], { ingredients: [722, 489] }), () => 0.99).join() === '722', 'Divine Log always lost, the broken rod never');

// ---- skill-ups (the era rule): only below the recipe, 60% under 50, 25% from 50, half on a break
const ups = (r, start, w, outcome, n, seed, rank = 10) => {
  const rng = seeded(seed); let hits = 0, total = 0;
  for (let i = 0; i < n; i++) { const s = skills(start, rank); const got = E.rollSkillUps(r, s, w, outcome, rng); if (got.length) { hits += 1; total += got[0].amount; } }
  return { rate: hits / n, avg: total / Math.max(1, hits) };
};
near(ups(fake([[1, 20]]), 190, world(), 'nq', 100000, 7).rate, 0.6, 0.006, '60% under 50');
near(ups(fake([[1, 60]]), 590, world(), 'nq', 100000, 8).rate, 0.25, 0.006, '25% from 50');
near(ups(fake([[1, 20]]), 190, world(), 'fail', 100000, 9).rate, 0.3, 0.006, 'half on a break');
ok(ups(fake([[1, 20]]), 200, world(), 'nq', 2000, 10).rate === 0, 'none at the recipe level');
ok(ups(fake([[1, 20]]), 140, world(), 'fail', 2000, 11).rate === 0, 'a break more than 5 levels under: none');
near(ups(fake([[1, 20]]), 190, world({ rate: 0.5 }), 'nq', 100000, 12).rate, 0.3, 0.006, 'the world rate');
near(ups(fake([[1, 20]]), 190, world(), 'nq', 100000, 13).avg, 1.15, 0.01, '+0.1 85% / +0.2 15% one level under');
near(ups(fake([[1, 34]]), 200, world(), 'nq', 100000, 14).avg, 0.4 * 2 + 0.3 * 3 + 0.2 * 4 + 0.1 * 5, 0.02, 'amounts 14 levels under');
near(ups(fake([[1, 75]]), 610, world(), 'nq', 50000, 15).avg, 1, 0, 'only +0.1 from 60');
near(ups(fake([[1, 20]]), 190, world({ rate: 10 }), 'nq', 20000, 16).avg, 1.15 * 3, 0.05, 'a 10x rate makes skill-ups three times as big');
ok(ups(fake([[1, 20]]), 99, world(), 'nq', 2000, 17, 0).avg === 1 && ups(fake([[1, 20]]), 100, world(), 'nq', 2000, 18, 0).rate === 0, "the guild rank's cap");
// the specialization rule: 400 points above 60.0 in all; one more point takes it from the highest other craft
let s = { skill: [0, 800, 800, 0, 0, 0, 0, 0], rank: Array(8).fill(10) };
let got = E.rollSkillUps(fake([[1, 90]]), s, world({ spec: 400 }), 'nq', () => 0);
ok(got.length === 2 && got[0].craft === 1 && got[0].amount === 1 && got[1].craft === 2 && got[1].amount === -1 && s.skill[1] === 801 && s.skill[2] === 799, 'specialization takes from the other craft');
s = { skill: [0, 800, 800, 0, 0, 0, 0, 0], rank: Array(8).fill(10) };
got = E.rollSkillUps(fake([[1, 90]]), s, world({ spec: 3200 }), 'nq', () => 0);
ok(got.length === 1 && s.skill[1] === 801 && s.skill[2] === 800, 'every craft to 100: nothing is taken');

// ---- the shop
const w = world();
const iron = E.offerOf(651, w);
// (2026-12-27) the auction prices are refreshed with the kit's price list: take them from the data, not by number
const ironAh = E.ITEMS[651].ah;
ok(iron && iron.source === 'ah' && iron.price === ironAh && ironAh < E.ITEMS[651].shop, 'Iron Ingot: the auction house is cheaper than the guild');
ok(E.offerOf(651, world({ ah: false })).source === 'shop' && E.offerOf(651, world({ ah: false })).price === 2700, 'hardcore: the guild shop only');
ok(E.offerOf(4096, world({ ah: false })) === null, 'hardcore: nobody sells crystals without the auction house');
ok(E.offerOf(651, world({ ahRate: 0.5 })).price === Math.floor(ironAh / 2), 'the auction price rate');
const above = Object.values(E.ITEMS).filter((it) => it.shop > 0 && [0.5, 1, 5, 50].some((ahRate) => E.offerOf(it.id, world({ ahRate })).price > it.shop));
ok(above.length === 0, `never above the shop, at any auction price rate: ${above.map((it) => it.name).join(', ')}`);

// ---- one craft at the bench
const NEED = E.needOf(bronze);                                   // what one Bronze Ingot takes (besides the Fire Crystal)
const ORE = Number(Object.keys(NEED)[0]);
const mats = (n, crystals = n, crystal = 4096) => { const b = { [crystal]: crystals }; Object.entries(NEED).forEach(([id, k]) => { b[id] = k * n; }); return b; };
const session = (over = {}) => ({ world: world(), skills: skills(100), keys: [], bags: {}, gil: 0, bench: E.freshBench(), rebuy: false, keep: false, ...over });
let x = session();
let step = E.craftOnce(bronze, x, seeded(20));
ok(!step.ok && step.why === 'materials' && step.missing.length === Object.keys(E.needOf(bronze)).length + 1 && step.missing.find((m) => m.id === 4096).n === 1, 'no materials: says what is missing');
ok(x.bench.n === 0 && x.gil === 0, 'nothing changes when it cannot be made');
x = session({ bags: mats(1) });
step = E.craftOnce(bronze, x, () => 0.5);
ok(step.ok && step.outcome === 'nq' && step.item === 649 && x.bench.made[649] === 1 && x.bench.used[ORE] === NEED[ORE] && x.bench.used[4096] === 1 && x.bags[ORE] === 0, 'bag materials are used and the result goes home');
x = session({ bags: mats(1), keep: true });
step = E.craftOnce(bronze, x, () => 0.5);
ok(step.ok && x.bench.stock[649] === 1 && !x.bench.made[649], 'keep: the result stays on the shelf');
x = session({ bags: { 4238: 1 }, bench: { ...E.freshBench(), stock: { ...NEED } } });
step = E.craftOnce(bronze, x, () => 0.5);
ok(step.ok && x.bench.used[4238] === 1 && !x.bench.stock[ORE] && !x.bench.used[ORE], 'the shelf first; an HQ crystal when it is the only one');
x = session({ bags: mats(1) });
step = E.craftOnce(bronze, x, () => 0.999);                       // breaks; the 0.999 rolls keep every material
ok(step.ok && step.outcome === 'fail' && step.lost.length === 0 && x.bench.used[4096] === 1 && !x.bench.used[ORE] && x.bags[ORE] === NEED[ORE], 'a break always uses the crystal');
x = session({ rebuy: true, gil: 5000 });
step = E.craftOnce(bronze, x, () => 0.5);
const cost = Object.entries(NEED).reduce((n, [id, k]) => n + k * E.offerOf(Number(id), w).price, 0) + E.offerOf(4096, w).price;
ok(step.ok && step.bought.length === Object.keys(NEED).length + 1 && x.gil === 5000 - cost && x.bench.gil === cost && !x.bench.used[ORE], 'auto-rebuy buys just what is missing');
x = session({ rebuy: true, gil: 10 });
step = E.craftOnce(bronze, x, () => 0.5);
ok(!step.ok && step.why === 'gil' && x.gil === 10, 'auto-rebuy stops when the gil runs out');
x = session({ rebuy: true, gil: 10 ** 7, world: world({ ah: false }) });
step = E.craftOnce(bronze, x, () => 0.5);
ok(!step.ok && step.why === 'materials', 'hardcore auto-rebuy: no crystals without the auction house');
ok(E.craftOnce(bronze, session({ skills: skills(0, 10), bags: mats(1), world: world({ tags: [1] }) }), () => 0.5).why === 'content', 'content switched off');
const keyed = E.RECIPES.find((r) => r.ki);
ok(E.craftOnce(keyed, session({ skills: skills(1000) }), () => 0.5).why === 'key', 'a key item recipe without the key item');
const rare = E.RECIPES.find((r) => E.ITEMS[r.results[0]].rare && !r.ki);
if (rare) ok(E.craftOnce(rare, session({ skills: skills(1000), bags: { [rare.results[0]]: 1 } }), () => 0.5).why === 'rare', 'a Rare result you already have');
ok(E.craftOnce(E.RECIPES.find((r) => r.level >= 60 && !r.ki), session({ skills: skills(100) }), () => 0.5).why === 'skill', 'far above the skill');
// send home, catch-up
x = session({ bags: mats(1000), keep: true });
const run = E.catchUp(bronze, x, 0, 10 * 3600 * 1000, seeded(30));
ok(run.steps.length === 480 && !run.stopped, 'catch-up: 4 hours at most, 480 crafts');
ok(x.bench.n === 480 && x.bench.used[4096] === 480, 'every catch-up craft is counted');
E.sendHome(x.bench);
ok(Object.keys(x.bench.stock).length === 0 && x.bench.made[649] > 300, 'send home empties the shelf');
// (2026-12-12, Minx, FalconX51) "craft 12, then stop": the number wins over the time away
x = session({ bags: mats(1000), keep: true });
const few = E.catchUp(bronze, x, 0, 10 * 3600 * 1000, seeded(32), 12);
ok(few.steps.length === 12 && !few.stopped && x.bench.n === 12, 'catch-up with a number: 12 crafts, however long the app was away');
ok(E.catchUp(bronze, session({ bags: mats(1000), keep: true }), 0, 60 * 1000, seeded(33), 12).steps.length === 2, 'catch-up with a number: no more than the time allows');
x = session({ bags: mats(2, 5) });
const short = E.catchUp(bronze, x, 0, 3600 * 1000, seeded(31));
ok(short.steps.length >= 2 && short.steps.length <= 5 && short.stopped && short.stopped.why === 'materials', 'catch-up stops when the materials run out');
// whatever happens, nothing is made from nothing: 3,000 random crafts, the books must balance
x = session({ bags: mats(70, 80), rebuy: true, gil: 200000 });
const start = { ...x.bags }; const gil0 = x.gil; const rngB = seeded(40);
let crafts = 0, results = 0;
for (let i = 0; i < 3000; i++) { const st = E.craftOnce(bronze, x, rngB); if (!st.ok) break; crafts += 1; if (st.outcome !== 'fail') results += st.qty; }
const usedOre = (x.bench.used[ORE] || 0); const boughtOre = x.bench.stock[ORE] || 0;
ok(x.bags[ORE] === start[ORE] - usedOre && x.bags[ORE] >= 0 && x.bags[4096] >= 0, 'bags never go below nothing');
ok(gil0 - x.gil === x.bench.gil && x.gil >= 0, 'gil spent is gil counted');
ok((x.bench.made[649] || 0) + (x.bench.made[650] || 0) === results && crafts === x.bench.n, 'results and crafts add up');
ok(boughtOre >= 0, 'shelf never negative');

// ---- (2026-12-18, Leith Valkyrian; Hurami) "Sell results" keeps a +1: an HQ that is another item is never sold
{
  const plus = fake([[1, 1]], { results: [649, 650, 650, 650] });        // HQ gives another item (650)
  const more = fake([[1, 1]], { results: [649, 649, 649, 649], qty: [1, 2, 3, 4] });   // HQ gives more of the same
  const hq = (r, sellTo, keep) => {
    for (let seed = 1; seed < 400; seed += 1) {
      const s = session({ skills: skills(1000, 10), bags: { 640: 2, 4096: 1 }, sellTo, keep });
      const step = E.craftOnce(r, s, seeded(seed));
      if (step.ok && step.outcome !== 'nq' && step.outcome !== 'fail') return { step, s };
    }
    return null;
  };
  const nq = (r, sellTo) => {
    for (let seed = 1; seed < 400; seed += 1) {
      const s = session({ skills: skills(1000, 10), bags: { 640: 2, 4096: 1 }, sellTo });
      const step = E.craftOnce(r, s, seeded(seed));
      if (step.ok && step.outcome === 'nq') return { step, s };
    }
    return null;
  };
  const a = hq(plus, 'npc', false);
  ok(a && a.step.sold === 0 && a.s.gil === 0 && a.s.bench.made[650] === 1 && !a.s.bench.sold, 'Sell results: a +1 is kept and sent home, not sold');
  const b = hq(plus, 'npc', true);
  ok(b && b.step.sold === 0 && b.s.bench.stock[650] === 1, 'Sell results with "keep here": the +1 stays on the shelf');
  const c = nq(plus, 'npc');
  ok(c && c.step.sold > 0 && c.s.gil === c.step.sold && !c.s.bench.made[649], 'Sell results: the normal result is still sold');
  const d = hq(more, 'npc', false);
  ok(d && d.step.sold > 0 && !d.s.bench.made[649], 'Sell results: an HQ that only makes more of the same item is sold');
  const e = hq(plus, null, false);
  ok(e && e.s.bench.made[650] === 1, 'switch off: as before');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(process.exitCode ? 'craft rules: FAILED' : `craft rules: ${checks} checks passed`);
