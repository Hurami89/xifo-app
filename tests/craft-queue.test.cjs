const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const src = fs.readFileSync(path.resolve(__dirname, '../src/CraftScreen.tsx'), 'utf8');
const slice = (start,stop) => {
  const a=src.indexOf(start);
  const b=src.indexOf(stop,a+1);
  assert.ok(a>=0 && b>a, start);
  return src.slice(a,b);
};
const helpers = slice('const partOf =','// Name searches');
const reads = slice('  const refresh = useCallback', '  useEffect(');
const handler = slice('  const flush = useCallback','  const soon =');
const js = ts.transpileModule(helpers + '\n' + reads + '\n' + handler + '\nreturn {flush, refresh};', {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
function fixture(send, load=async()=>({cards:[],pending:[]})) {
  const E = {CRAFTS:['Smithing'], freshBench:()=>({stock:{},skill:[0],used:{},made:{},sold:{},earned:0,n:0,gil:0})};
  const state = {
    saveFor:{current:'Test'}, saveRef:{current:{bench:E.freshBench(),outbox:null}},
    revision:{current:1},lastMe:{current:0},sendingFor:{current:new Set()}, pending:[], sent:[], message:'', ids:0, exports:{}, E,
  };
  const ctx = {...state, useCallback:(f)=>f,
    update:f=>{const copy=structuredClone(state.saveRef.current); f(copy); state.saveRef.current=copy;},
    me:load, setUnpaired:()=>{}, setCards:c=>{state.cards=c;},
    setPending:f=>{state.pending=typeof f==='function'?f(state.pending):f;}, setSending:s=>{state.message=s;},
    newId:()=> 'batch'+(++state.ids), sendReport:async out=>{state.sent.push(out); return send(out);},
  };
  Object.assign(state,new Function(...Object.keys(ctx),js)(...Object.values(ctx)));
  return state;
}
const old=()=>({id:'old',char:'Test',craft:{made:[{item:42,count:2}],gil:10}});
test('Send now retries the old id before sending new work once',async()=>{
  const f=fixture(()=>({ok:true}));
  const s=f.saveRef.current;
  s.outbox=old(); s.bench.made[99]=3; s.bench.gil=45; s.bench.stock[100]=6;
  await f.flush();
  assert.deepEqual(f.sent.map(x=>x.id),['old','batch1']);
  assert.deepEqual(f.sent[1].craft.made,[{item:99,count:3}]);
  assert.deepEqual(f.pending.map(x=>x.gil),[10,45]);
  assert.deepEqual(f.saveRef.current.bench.stock,{100:6});
  await f.flush();
  assert.equal(f.sent.length,2);
});
test('offline retry retains both batches and does not claim delivery',async()=>{
  let ok=false;
  const f=fixture(()=>ok?{ok:true}:{offline:true});
  const s=f.saveRef.current;
  s.outbox=old(); s.bench.gil=1;
  await f.flush();
  assert.deepEqual(f.saveRef.current.outbox,old());
  assert.equal(f.saveRef.current.bench.gil,1);
  assert.equal(f.pending.length,0);
  ok=true;
  await f.flush();
  assert.deepEqual(f.sent.map(x=>x.id),['old','old','batch1']);
});
test('concurrent taps and a late acknowledgement do not touch a new character',async()=>{
  let finish;
  const gate=new Promise(resolve=>{finish=resolve;});
  const f=fixture(()=>gate);
  f.saveRef.current.outbox=old();
  const a=f.flush(), b=f.flush();
  assert.equal(f.sent.length,1);
  f.saveFor.current='Other'; f.message='';
  f.saveRef.current={outbox:null,bench:f.E.freshBench()};
  f.saveRef.current.bench.gil=42;
  finish({ok:true}); await Promise.all([a,b]);
  assert.equal(f.message,'');
  assert.equal(f.saveRef.current.bench.gil,42);
  assert.deepEqual(f.pending.map(x=>x.char),['Test']);
  assert.equal(f.sendingFor.current.size,0);
});
test('changes arriving during a send are drained once and failures stay retryable',async()=>{
  let finish;
  const gate=new Promise(resolve=>{finish=resolve;});
  const f=fixture(out=>out.id==='batch1'?gate:{error:'Busy'});
  f.saveRef.current.bench.earned=80;
  const a=f.flush();
  f.saveRef.current.bench.made[32]=2;
  const b=f.flush();
  finish({ok:true}); await Promise.all([a,b]);
  assert.equal(f.pending.length,1);
  assert.equal(f.saveRef.current.outbox.id,'batch2');
  assert.equal(f.message,'Busy');
});
test('the shelf distinguishes unsent, queued items, gil-only and unrelated reports',()=>{
  const f=fixture(()=>({ok:true}));
  const d=f.exports.craftDelivery;
  const bench=f.E.freshBench(); bench.stock[12]=2;
  assert.deepEqual(d([{market:{}}],null,bench),{unsent:false,message:''});
  const local=d([],old(),bench);
  assert.equal(local.unsent,true);
  assert.doesNotMatch(local.message,/queued|delivery box/i);
  const gil=d([{craft:{gil:1,made:[]}}],null,bench);
  assert.equal(gil.unsent,false);
  assert.match(gil.message,/gil.*world starts.*log out.*STOP.*PLAY/i);
  assert.doesNotMatch(gil.message,/delivery box/);
  bench.made[32]=20;
  const both=d([old()],null,bench);
  assert.equal(both.unsent,true);
  assert.match(both.message,/XITrove.*Mog House.*delivery box.*2 items/);
  assert.doesNotMatch(both.message,/22 items/);
});
test('a completed retry does not recreate a delivery or subtract the same gil twice',async()=>{
  const f=fixture(()=>({ok:true,again:true}),async()=>({cards:[{name:'Test',gil:90}],pending:[]}));
  f.saveRef.current.outbox=old();
  f.pending=[old()];
  await f.flush();
  assert.equal(f.saveRef.current.outbox,null);
  assert.equal(f.cards[0].gil,90);
  assert.deepEqual(f.pending,[]);
  assert.match(f.message,/no longer in the queue/);
});
test('an id still waiting at the hub uses the authoritative row and sends the newer bench',async()=>{
  const waiting={...old(),gil:10,craft:{made:[{item:42,count:1}],gil:10}};
  const f=fixture(out=>({ok:true,again:out.id==='old'}),async()=>({cards:[{name:'Test'}],pending:[waiting]}));
  f.saveRef.current.outbox=old();
  f.saveRef.current.bench.gil=4;
  await f.flush();
  assert.deepEqual(f.sent.map(x=>x.id),['old','batch1']);
  assert.deepEqual(f.pending.map(x=>x.gil),[10,4]);
  assert.equal(f.pending[0].craft.made[0].count,1);
  assert.equal(f.saveRef.current.outbox,null);
});
test('an unverified duplicate retains its id and newer work, with no claimed delivery',async()=>{
  for (const response of [{offline:true},{cards:[]},{unpaired:true}]) {
    const f=fixture(()=>({ok:true,again:true}),async()=>response);
    f.saveRef.current.outbox=old();
    f.saveRef.current.bench.gil=4;
    await f.flush();
    assert.deepEqual(f.sent.map(x=>x.id),['old']);
    assert.equal(f.saveRef.current.outbox.id,'old');
    assert.equal(f.saveRef.current.bench.gil,4);
    assert.deepEqual(f.pending,[]);
    assert.match(f.message,/could not check/i);
  }
});
test('a read begun before acknowledgement cannot overwrite the local queue or its cache',async()=>{
  let finish,canCache;
  const f=fixture(()=>({ok:true}),current=>{canCache=current;return new Promise(resolve=>{finish=resolve;});});
  const read=f.refresh();
  f.saveRef.current.bench.gil=45;
  await f.flush();
  finish({cards:[{name:'Test'}],pending:[]});
  assert.equal(await read,null);
  assert.equal(canCache(),false);
  assert.deepEqual(f.pending.map(x=>x.gil),[45]);
});
test('older reads lose to a newer snapshot while an id is being rechecked',async()=>{
  let finish;
  const gate=new Promise(resolve=>{finish=resolve;});
  let n=0;
  const f=fixture(()=>({ok:true,again:true}),()=>++n===1?gate:{cards:[{name:'Test',gil:90}],pending:[]});
  f.saveRef.current.outbox=old();
  const retry=f.flush();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(n,1,'the duplicate must start its queue check');
  await f.refresh();
  finish({cards:[{name:'Test',gil:100}],pending:[old()]});
  await retry;
  assert.deepEqual(f.pending,[]);
  assert.equal(f.cards[0].gil,90);
  assert.equal(f.saveRef.current.outbox.id,'old');
  await f.flush();
  assert.equal(f.saveRef.current.outbox,null);
});
