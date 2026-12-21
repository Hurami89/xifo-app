// Exercise the actual Desktop preference hooks with deferred storage, without a native runtime.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {test}=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.resolve(__dirname,'../src/Desktop.tsx'),'utf8');
const start=src.indexOf('const [radio, setRadio]'),end=src.indexOf('const returnTo =',start);
assert.ok(start>=0 && end>start);
const js=ts.transpileModule('function state(){'+src.slice(start,end)+'return {showBar,opened,onShowBar};}',{
 compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function mount(){
 const cells=[],writes=[],finish=[];
 let read,cleanup,cursor;
 const pending=new Promise(resolve=>{read=resolve});
 const getJSON=(key,fallback)=>{assert.equal(key,'xifo.vsr.showBar');assert.equal(fallback,false);return pending;};
 const setJSON=(key,val)=>new Promise(resolve=>{
    assert.equal(key,'xifo.vsr.showBar');writes.push(val);finish.push(resolve);
 });
 function useState(initial){
    const i=cursor++;
    if(!(i in cells))cells[i]=initial;
    return [cells[i],val=>{cells[i]=val}];
 }
 const React={useRef:val=>useState({current:val})[0]};
 const useEffect=fn=>{if(!cleanup)cleanup=fn()};
 const draw=new Function('useState','useEffect','React','getJSON','setJSON',js+'\nreturn state;')(useState,useEffect,React,getJSON,setJSON);
 const render=()=>{cursor=0;return draw()};
 const first=render();
 return {render,first,read,writes,finish,cleanup};
}
test('Start hidden with no audio setup. Only an explicit boolean opt-in restores the mini-player.',async()=>{
 for(const value of [undefined,false,null,1,'true',true]){
   const m=mount();
   assert.equal(m.first.showBar,false);assert.equal(m.first.opened,false);
   m.read(value);await tick();
   assert.equal(m.render().showBar,value===true);assert.equal(m.render().opened,value===true);
   assert.deepEqual(m.writes,[]);
 }
});
test('Rapid on/off wins over a late saved opt-in and writes in order, keeping the session mounted',async()=>{
 const m=mount();
 m.first.onShowBar(true);
 assert.equal(m.render().showBar,true);
 m.render().onShowBar(false);
 m.read(true);await tick();
 assert.equal(m.render().showBar,false);assert.equal(m.render().opened,true);
 assert.deepEqual(m.writes,[true]);m.finish.shift()();await tick();
 assert.deepEqual(m.writes,[true,false]);m.finish.shift()();await tick();
});
test('Ignore storage response after unmount',async()=>{
 const m=mount();m.cleanup();m.read(true);await tick();
 assert.equal(m.render().opened,false);
});
