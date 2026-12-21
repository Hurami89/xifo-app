// Run with node --test tools/test-venture-timeline.cjs. No Expo runtime or network required.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../src/ventures/timeline.ts');
const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const timeline = {};
new Function('exports', outputText)(timeline);
const { stateAt } = timeline;

const leave = { t: 0, k: 'leave' };
const arrive = { t: 60, k: 'arrive', camp: 'dunes' };
const party = { t: 80, k: 'party' };
const first = { t: 180, k: 'kill', c: 'dunes', m: 0, x: 101, sc: 'Fusion' };
const rest = { t: 180, k: 'rest', d: 90 };
const second = { t: 370, k: 'kill', c: 'dunes', m: 2, x: 230, up: [[0, 20]] };
const move = { t: 490, k: 'move', camp: 'qufim' };
const third = { t: 700, k: 'kill', c: 'qufim', m: 1, x: 300, close: true };
const home = { t: 760, k: 'home' };
const events = Object.freeze([leave, arrive, party, first, rest, second, move, third, home].map(Object.freeze));
const at = (sec, over = false) => stateAt(events, sec, over);

test('travel shows the destination, without recruits or future rewards', () => {
  assert.deepEqual(at(30), {
    phase: 'road', camp: 'dunes', fighting: null, last: null, hp: 1, roadT: 0.5,
    joined: false, kills: 0, exp: 0, latest: null,
  });
  assert.equal(at(-1).roadT, 0);
  assert.equal(at(60).phase, 'fight');
  assert.equal(at(60).hp, 1);
  assert.equal(at(79).fighting, first);
  assert.equal(at(79).latest, arrive);
  assert.equal(at(79).joined, false);
  assert.equal(at(80).joined, true);
  assert.equal(at(80).latest, party);
  assert.equal(at(120).hp, 0.5);
  assert.equal(at(179).hp, 0.03);
});

test('older plans without a party event join on arrival and change target at a kill', () => {
  const old = [leave, arrive, first, second, home];
  assert.equal(stateAt(old, 59, false).joined, false);
  assert.equal(stateAt(old, 60, false).joined, true);
  const s = stateAt(old, 180, false);
  assert.equal(s.fighting, second);
  assert.equal(s.last, first);
  assert.equal(s.hp, 1);
  assert.equal(s.kills, 1);
  assert.equal(s.exp, 101);
});

test('simultaneous kill and rest count once and leave the next target fresh', () => {
  const s = at(180);
  assert.equal(s.phase, 'rest');
  assert.equal(s.kills, 1);
  assert.equal(s.exp, 101);
  assert.equal(s.last, first);
  assert.equal(s.latest, rest);
  assert.equal(at(269).fighting, null);
  assert.equal(at(270).fighting, second);
  assert.equal(at(270).hp, 1);
  assert.equal(at(320).hp, 0.5);
});

test('a future move or mismatched camp cannot leak the next monster', () => {
  assert.equal(at(370).fighting, null);
  assert.equal(at(489).camp, 'dunes');
  assert.equal(at(489).fighting, null);
  assert.equal(at(489).latest, second);
  assert.equal(at(490).camp, 'qufim');
  assert.equal(at(490).latest, move);
  assert.equal(at(490).hp, 1);
  assert.equal(at(595).fighting, third);
  assert.equal(at(595).hp, 0.5);
  assert.equal(stateAt([arrive, third], 400, false).fighting, null);
});

test('the last kill remains available for its payoff without respawning a target', () => {
  const s = at(700);
  assert.equal(s.last, third);
  assert.equal(s.fighting, null);
  assert.equal(s.phase, 'fight');
  assert.equal(s.kills, 3);
  assert.equal(s.exp, 631);
  assert.equal(at(760, true).latest, third);
  assert.equal(at(760, true).phase, 'home');
  assert.equal(at(760, true).fighting, null);
});

test('recall at any phase suppresses combat and preserves only past rewards', () => {
  for (const sec of [10, 150, 211, 490]) {
    assert.equal(at(sec, true).phase, 'home');
    assert.equal(at(sec, true).fighting, null);
  }
  assert.equal(at(150, true).exp, 0);
  assert.equal(at(211, true).exp, 101);
  assert.equal(at(490, true).exp, 331);
  assert.equal(stateAt([], 0, false).fighting, null);
});
