const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const read = (f) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
const mod = {exports: {}};
new Function('exports', ts.transpileModule(read('src/guildRank.ts'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText)(mod.exports);
const {capLine, RANKS} = mod.exports;
const SKILLS = ['Fishing', 'Woodworking', 'Smithing', 'Goldsmithing', 'Clothcraft', 'Leathercraft', 'Bonecraft', 'Alchemy', 'Cooking'];

test('every skill below 100 is sent to its guild with the right cap', () => {
  for (const s of SKILLS) for (let rank = 0; rank < 9; rank++) {
    const line = capLine(s, rank);
    assert.ok(line.includes(`at ${(rank + 1) * 10},`) && line.includes(RANKS[rank]) && /next test/.test(line), line);
  }
});

test('no skill is sent to a test at 100', () => {
  for (const s of SKILLS) for (const rank of [9, 10]) {
    const line = capLine(s, rank);
    assert.ok(/no test left/.test(line) && !/next test|go higher/.test(line), line);
  }
});

test('both screens use the shared line', () => {
  for (const f of ['src/FishScreen.tsx', 'src/CraftScreen.tsx']) {
    const src = read(f);
    assert.ok(src.includes('capLine('), f);
    assert.ok(!/Rank up at the|Pass the guild's test/.test(src), f);
  }
});
