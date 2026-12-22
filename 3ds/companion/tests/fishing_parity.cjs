// Optional numerical cross-check after the offline fishing executable runs.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const app = path.resolve(process.argv[2]);
const ts = require(path.join(app,'node_modules/typescript'));
const code = fs.readFileSync(path.join(app,'src/fishing/engine.ts'),'utf8');
const data = JSON.parse(fs.readFileSync(path.join(app,'src/fishData.json'),'utf8'));
const context = {exports:{}, require(module) {
    assert.equal(module,'../fishData.json');
    return {__esModule:true,default:data};
}};
const compiled = ts.transpileModule(code,{compilerOptions:{
    target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}});
vm.runInNewContext(compiled.outputText,context,{timeout:3000});
const e=context.exports, stream=fs.readFileSync('fishing-parity.bin');
let offset=0;
function next() {
    const n=stream.readInt16LE(offset);
    offset+=2;
    return n;
}
for(const fish of Object.values(e.FISH)) for(const rod of Object.values(e.RODS))
    for(const skill of [0,11,37,75,110]) for(const crit of [false,true]) {
        const p=e.fightParams(fish,rod,skill,crit);
        const stamina=Math.floor((fish.skill+36)/2)*100;
        assert.equal(next(),e.loseChance(fish,skill,rod)[0]);
        assert.equal(next(),stamina);
        // Hit damage on 3DS uses integer stamina points.
        assert(Math.abs(next()-p.hit*stamina/100)<1.00001);
        assert.equal(next(),Math.round(p.heal*stamina/100));
        assert.equal(next(),Math.round(p.pull*stamina/100)||0);
        assert.equal(next(),Math.round(1000*p.every));
        assert.equal(next(),Math.round(1000*p.window));
    }
assert.equal(offset,stream.length);
console.log('PASS:',stream.length/14,'matching fishing rule combinations from src/fishing/engine.ts');
