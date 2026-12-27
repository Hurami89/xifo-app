// Checks of the Fish / Craft gear (src/toolgear.ts) and what it does to Craftzilla's odds (src/crafting/engine.ts).
//   node scripts/test-toolgear.js
// Both files are transpiled to a temporary folder and run as they are.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gear-'));
const opts = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, resolveJsonModule: true } };
fs.mkdirSync(path.join(tmp, 'crafting'));
fs.writeFileSync(path.join(tmp, 'crafting', 'engine.js'), ts.transpileModule(fs.readFileSync(path.join(root, 'src/crafting/engine.ts'), 'utf8'), opts).outputText);
fs.copyFileSync(path.join(root, 'src/crafting/data.json'), path.join(tmp, 'crafting', 'data.json'));
fs.copyFileSync(path.join(root, 'src/crafting/toolGear.json'), path.join(tmp, 'crafting', 'toolGear.json'));
fs.writeFileSync(path.join(tmp, 'toolgear.js'), ts.transpileModule(fs.readFileSync(path.join(root, 'src/toolgear.ts'), 'utf8'), opts).outputText);
const E = require(path.join(tmp, 'crafting', 'engine.js'));
const G = require(path.join(tmp, 'toolgear.js'));

let checks = 0;
const ok = (cond, what) => { checks += 1; if (!cond) { console.error('FAILED: ' + what); process.exitCode = 1; } };

// the table: the Fisherman's set and Waders help fishing, the guild aprons help their craft, the craft rings block HQ
const byName = (n) => Number(Object.keys(G.TOOL_GEAR).find((k) => G.TOOL_GEAR[k].name === n));
const gloves = byName("Fisherman's Gloves"), waders = byName('Waders'), anglerBody = byName("Angler's Tunica");
const gsApron = byName("Goldsmith's Apron"), gsRing = byName("Goldsmith's Ring"), specs = byName('Shaded Spectacles');
ok(gloves && waders && anglerBody && gsApron && gsRing && specs, 'the pieces are in the table');
ok(G.TOOL_GEAR[waders].fish === 2 && G.TOOL_GEAR[gloves].fish === 1, 'Waders +2, gloves +1 fishing');
ok(G.TOOL_GEAR[gsApron].craft[2] === 1 && G.TOOL_GEAR[gsRing].ring === 2, 'Goldsmithing apron +1, Goldsmith\'s Ring');
const extras = [23033, 23867, 23868, 23869, 25725, 26406]; // Forever pieces and Kupo Shield
ok(!Object.keys(G.TOOL_GEAR).some((k) => (Number(k) >= 18200 && !extras.includes(Number(k))) || G.TOOL_GEAR[k].level > 75), 'era gear and supported extras only');
ok(G.TOOL_GEAR['25725'] && G.TOOL_GEAR['25725'].fish === 1 && G.TOOL_GEAR['25725'].slot === 32, 'the Forever Beta Shirt: Fishing +1 on the body');

const fishSlots = G.SLOTS.fish, slot = (game, key) => G.SLOTS[game].find((s) => s.key === key);
// fits: owned, the right slot, the level
ok(G.fits('fish', slot('fish', 'hands'), [gloves, waders], 1, 1, {}).join() === String(gloves), 'gloves fit the hands only');
ok(G.fits('fish', slot('fish', 'feet'), [waders], 1, 1, {}).join() === String(waders), 'Waders fit the feet');
ok(G.fits('fish', slot('fish', 'body'), [anglerBody], 1, 14, {}).length === 0, "Angler's Tunica needs level 15");
ok(G.fits('fish', slot('fish', 'body'), [anglerBody], 1, 15, {}).length === 1, "Angler's Tunica at level 15");
ok(G.fits('fish', slot('fish', 'body'), [gsApron], 1, 75, {}).length === 0, 'a crafting apron does nothing for fishing');
// bonus: what is worn and still owned
let b = G.bonusOf('fish', { hands: gloves, feet: waders }, [gloves, waders], 1, 1);
ok(b.fish === 3, `fishing +3 (${b.fish})`);
b = G.bonusOf('fish', { hands: gloves, feet: waders }, [waders], 1, 1);
ok(b.fish === 2, 'gear no longer owned stops counting');
// one ring can't be worn twice
ok(G.fits('craft', slot('craft', 'ring2'), [gsRing], 1, 1, { ring1: gsRing }).length === 0, 'a ring in one slot is not offered for the other');
b = G.bonusOf('craft', { body: gsApron, head: specs, ring1: gsRing }, [gsApron, specs, gsRing], 1, 1);
ok(b.craft[2] === 2 && b.ring[2] && !b.ring[1], 'Goldsmithing +2 and the ring');
ok(fishSlots.map(s => s.key).join() === 'main,head,neck,body,hands,legs,feet', 'fishing slots include the pole, patch and torque');
ok(slot('fish', 'neck').mask === 512 && slot('craft', 'neck').mask === 512 && slot('craft', 'sub').mask === 2, 'neck and sub masks');
ok(G.bonusOf('fish', { neck: 10925 }, [10925], 1, 75).fish === 2, "Fisher's Torque gives Fishing +2");
ok(G.bonusOf('fish', { neck: 10925 }, [10925], 1, 74).fish === 0, "Fisher's Torque requires level 75");
for (let c = 0; c < 8; c++) {
  const torque = 10948 + c;
  const result = G.bonusOf('craft', { neck: torque, sub: 26406 }, [torque, 26406], 1, 70);
  ok(result.craft.every((v, i) => v === (c === i ? 5 : 3)), 'Kupo Shield and torque ' + torque);
}
ok(G.bonusOf('craft', { sub: 26406, neck: 10948 }, [10948], 1, 69).craft.every(v => !v), 'unowned shield and underlevel torque give no bonus');

// the engine: gear raises the skill a recipe is measured against, not the real skill
const r = E.RECIPES.find((x) => x.skills.length === 1 && x.skills[0][0] === 2 && x.skills[0][1] >= 8 && x.skills[0][1] <= 20);
ok(!!r, 'a goldsmithing recipe');
const lv = r.skills[0][1];
const plain = { skill: [0, 0, (lv - 2) * 10, 0, 0, 0, 0, 0], rank: [0, 0, 1, 0, 0, 0, 0, 0] };
const geared = { ...plain, skill: [...plain.skill], bonus: [0, 0, 2, 0, 0, 0, 0, 0] };
const o0 = E.odds(r, plain, E.DEFAULT_WORLD), o1 = E.odds(r, geared, E.DEFAULT_WORLD);
ok(Math.round(o0.success) === 85 && Math.round(o1.success) === 95, `2 levels under: 85% -> 95% with +2 (${o0.success}, ${o1.success})`);
ok(o0.hq === 0 && o1.hq > 0, 'at the recipe level with gear, HQ becomes possible');
const ringed = { ...geared, ring: [false, false, true, false, false, false, false, false] };
const o2 = E.odds(r, ringed, E.DEFAULT_WORLD);
ok(o2.hq === 0 && Math.round(o2.success) === 96, `the ring: no HQ, success +1 (${o2.success})`);
let hq = 0; let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (let i = 0; i < 4000; i++) if (E.rollSynth(r, ringed, { ...E.DEFAULT_WORLD, hq: 50 }, rng).outcome.startsWith('hq')) hq++;
ok(hq === 0, 'never an HQ with the ring');
// skill-ups follow the real skill: the same chance with or without gear
const s1 = { ...plain, skill: [...plain.skill] }, s2 = { ...geared, skill: [...geared.skill] };
let up1 = 0, up2 = 0; seed = 11;
for (let i = 0; i < 3000; i++) { const t = { ...s1, skill: [...s1.skill] }; if (E.rollSkillUps(r, t, E.DEFAULT_WORLD, 'nq', rng).length) up1++; }
seed = 11;
for (let i = 0; i < 3000; i++) { const t = { ...s2, skill: [...s2.skill] }; if (E.rollSkillUps(r, t, E.DEFAULT_WORLD, 'nq', rng).length) up2++; }
ok(up1 === up2 && up1 > 0, `skill-ups unchanged by gear (${up1} / ${up2})`);
ok(E.skillOk(r, { ...plain, skill: [0, 0, (lv - 16) * 10, 0, 0, 0, 0, 0] }) === false
  && E.skillOk(r, { ...plain, skill: [0, 0, (lv - 16) * 10, 0, 0, 0, 0, 0], bonus: [0, 0, 1, 0, 0, 0, 0, 0] }) === true,
  'gear counts for the 15-level limit, as in the game');

console.log(`tool gear: ${checks} checks ${process.exitCode ? 'with failures' : 'passed'}`);
