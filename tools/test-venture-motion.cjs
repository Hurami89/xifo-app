// Run with node --test tools/test-venture-motion.cjs. Pure choreography, no game or Expo runtime.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../src/ventures/motion.ts');
const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const motion = {};
new Function('exports', outputText)(motion);
const { ENEMY, actionFor, beats, chainColors, formation, isCast, isShot, isSupport, position, stride } = motion;
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, `expected ${x} to be near ${y}`);
const inFrame = ({ x, y }) => assert.ok(x >= 0 && x < 240 && y >= 0 && y < 126, `outside stage at ${x}, ${y}`);

test('an empty roster has no attacks or counter', () => {
  const empty = beats(0, 2.5);
  assert.equal(empty.counter, Infinity);
  assert.equal(empty.at(0).dt, Infinity);
});

test('formation keeps tanks in front and preserves original indexes for level-ups', () => {
  const team = Object.freeze(['WHM', 'RNG', 'DRG', 'PLD', 'NIN', 'BLM'].map(job => Object.freeze({ job })));
  const ordered = formation(team);
  assert.deepEqual(ordered.map(({ i }) => i), [3, 4, 2, 1, 0, 5]);
  for (const { m, i } of ordered) assert.equal(m, team[i]);
  for (const job of ['PLD', 'NIN', 'WAR', 'RUN']) {
    const [front] = formation([{ job: 'BRD' }, { job: 'MNK' }, { job }]);
    assert.equal(front.m.job, job);
  }
});

test('all 22 jobs get the expected solo or party actions, including alternating spells and support', () => {
  const patterns = {
    WAR: ['slash'], MNK: ['double'], WHM: ['heal', 'heal', 'magic'], BLM: ['magic'],
    RDM: ['magic', 'slash'], THF: ['pierce'], PLD: ['slash'], DRK: ['slash'], BST: ['slash'],
    BRD: ['song', 'magic'], RNG: ['arrow'], SAM: ['slash'], NIN: ['double'],
    DRG: ['jump', 'pierce', 'pierce'], SMN: ['magic'], BLU: ['magic', 'slash'], COR: ['shot'], PUP: ['double'],
    DNC: ['double'], SCH: ['magic'], GEO: ['magic'], RUN: ['slash'],
  };
  for (const [job, pattern] of Object.entries(patterns)) {
    for (let turn = 0; turn < 6; turn++) {
      const expected = pattern[turn % pattern.length];
      assert.equal(actionFor({ job }, turn, false), expected, job);
      assert.equal(actionFor({ job, weapon: 0 }, turn, true), isSupport(expected) ? 'magic' : expected, job);
    }
  }
});

test('equipped skill codes select melee, archery, marksmanship or throwing motion', () => {
  for (const [weapon, action] of [[1, 'double'], [2, 'pierce'], [3, 'slash'], [8, 'pierce'],
    [25, 'arrow'], [26, 'shot'], [27, 'arrow']]) {
    assert.equal(actionFor({ job: 'WAR', weapon }, 1, false), action);
  }
  assert.equal(actionFor({ job: 'RNG', weapon: 26 }, 0, false), 'shot');
  assert.equal(actionFor({ job: 'COR', weapon: 25 }, 0, false), 'arrow');
});

test('one to six actors fit the stage at every phase, with clear space around the fire', () => {
  inFrame(ENEMY);
  for (let count = 1; count <= 6; count++) {
    for (const phase of ['road', 'fight', 'rest', 'home']) {
      for (const roadT of [0, 0.5, 1]) {
        const slots = Array.from({ length: count }, (_, i) => position(i, count, phase, roadT));
        slots.forEach((spot, i) => {
          inFrame(spot);
          for (const other of slots.slice(0, i)) {
            assert.ok(Math.hypot(spot.x - other.x, spot.y - other.y) >= 20);
          }
          if (phase === 'rest') assert.ok(Math.abs(spot.x - 120) >= 20);
          if (phase === 'fight') assert.ok(spot.x < ENEMY.x - 34);
          if (phase === 'road' && roadT > 0) assert.ok(spot.x > position(i, count, phase, 0).x);
        });
      }
    }
  }
});

test('each member acts once per round, with one distinct counter after each group of up to three', () => {
  const rounds = [
    [1.65, [0, 'counter']],
    [1.25, [0, 1, 'counter']],
    [1.25, [0, 1, 2, 'counter']],
    [1.04, [0, 1, 2, 'counter', 3, 'counter']],
    [1.04, [0, 1, 2, 'counter', 3, 4, 'counter']],
    [1.04, [0, 1, 2, 'counter', 3, 4, 5, 'counter']],
  ];
  rounds.forEach(([step, order], index) => {
    const count = index + 1;
    for (const round of [0, 1, 1000]) {
      order.forEach((actor, beat) => {
        for (const delta of [-0.1, 0, 0.1]) {
          const cue = beats(count, (round * order.length + beat) * step + delta);
          if (actor === 'counter') near(cue.counter, delta);
          else assert.ok(Math.abs(cue.counter) > 0.8);
          for (let i = 0; i < count; i++) {
            const { dt, turn } = cue.at(i);
            if (i === actor) {
              near(dt, delta);
              assert.equal(turn, round);
            } else {
              assert.ok(Math.abs(dt) > 0.8);
            }
          }
        }
      });
    }
  });
});

test('casters and ranged actions hold position, and only songs and heals target allies', () => {
  const start = Object.freeze(position(5, 6, 'fight', 1));
  for (const action of ['arrow', 'shot', 'magic', 'heal', 'song']) {
    assert.equal(isShot(action), ['arrow', 'shot'].includes(action));
    assert.equal(isCast(action), ['magic', 'heal', 'song'].includes(action));
    assert.equal(isSupport(action), ['heal', 'song'].includes(action));
    for (const dt of [-0.5, 0, 0.4]) assert.deepEqual(stride(action, dt, start), start);
  }
});

test('melee closes to the target, lands and recovers, with extra height for Dragoon', () => {
  for (let slot = 0; slot < 6; slot++) {
    const start = Object.freeze(position(slot, 6, 'fight', 1));
    for (const action of ['slash', 'pierce', 'double', 'jump']) {
      assert.ok(!isCast(action) && !isSupport(action) && !isShot(action));
      for (let n = -16; n <= 16; n++) inFrame(stride(action, n / 20, start));
      assert.deepEqual(stride(action, -0.8, start), start);
      assert.deepEqual(stride(action, 0.8, start), start);
      const impact = stride(action, 0.04, start);
      near(impact.x, ENEMY.x - (action === 'pierce' ? 34 : 29));
      near(impact.y, ENEMY.y);
    }
    assert.ok(stride('jump', -0.28, start).y < stride('slash', -0.28, start).y - 30);
  }
});

test('the entire 14-chain hub vocabulary has distinct, valid color pairs', () => {
  const names = ['Fragmentation', 'Distortion', 'Fusion', 'Gravitation', 'Scission', 'Liquefaction',
    'Detonation', 'Impaction', 'Reverberation', 'Induration', 'Compression', 'Transfixion', 'Light', 'Darkness'];
  for (const name of names) {
    const pair = chainColors[name];
    assert.equal(pair?.length, 2, name);
    assert.notEqual(pair[0], pair[1]);
    for (const color of pair) assert.match(color, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(new Set(names.map(name => chainColors[name].join())).size, names.length);
});
