// Optional exact comparison with the checkout's own TypeScript engine.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const app = path.resolve(process.argv[2]);
const ts = require(path.join(app,'node_modules/typescript'));
const vm = require('node:vm');
function transpile(name, data) {
  const code = fs.readFileSync(path.join(app,'src/weather',name+'.ts'),'utf8');
  const context = {exports: {}, require: (module) => {
    assert.equal(module,'./data');
    return data;
  }};
  const compiled = ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}});
  vm.runInNewContext(compiled.outputText, context, {timeout:3000});
  return context.exports;
}
const engine=transpile('engine',transpile('data'));
const encoded=fs.readFileSync('parity.bin');
let offset=0;
for (const first of [0,228000]) for (const z of engine.ZONES) for (let day=first; day<first+engine.CYCLE; ++day) {
  for (const odds of [engine.oddsFor(z,day),engine.oddsAt(z,day,2),engine.oddsAt(z,day,23)]) {
    assert.equal(encoded[offset++],odds.length);
    for (const o of odds) {
      assert.equal(encoded[offset++],o.wx);
      assert.equal(encoded[offset++],o.pct);
    }
  }
}
for (let day=-84;day<84;++day) {
  const m=engine.moonOf(day);
  assert.equal(encoded[offset++],engine.MOON_NAMES.indexOf(m.name));
  assert.equal(encoded[offset++],m.pct);
}
assert.equal(offset,encoded.length);
console.log('PASS: exact agreement with src/weather/engine.ts on two cycles of every zone, by day and by hour, and lunar phases');
