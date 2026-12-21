const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');

const file = path.join(__dirname,'../src/Vista.tsx');
const compiled = ts.transpileModule(fs.readFileSync(file,'utf8')+'\nexport {Picture,Reel};',{
  fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},
}).outputText;
function harness(initial,opts={}) {
  const state=initial.slice(), refs=[];
  let hook=0,ref=0,watch;
  const react = {...React,useState:defaultValue=>{
    const i=hook++;
    if(state[i]===undefined)state[i]=defaultValue;
    return [state[i], next=>{state[i]=typeof next==='function'?next(state[i]):next;}];
  },useRef:value=>refs[ref++]??={current:value},useEffect:fn=>watch=fn};
  const mod={};
  const modules={'react':react, 'react/jsx-runtime':require('react/jsx-runtime'),
    'react-native':opts.rn||RN,'expo-linear-gradient':{LinearGradient:'gradient'},
    './ui':{C:{name:'dark'},ART:{banners:[0,1,2,3,4],wallpaper:'backup'},T:'text',F:{}},
    './scenery':{views:Array.from({length:5},(_,i)=>({title:String(i),source:i})),
      useSceneryMotion:active=>({motion:active && !opts.reduced, reduced:!!opts.reduced})}};
  new Function('require','exports',compiled)(id=>modules[id],mod);
  return {state,run(name,props){hook=0;ref=0;return mod[name](props);},effect:()=>watch()};
}
function nodes(n) {
  if(Array.isArray(n))return n.flatMap(nodes);
  return n?.props?[n,...nodes(n.props.children)]:[];
}
test('Home starts a single eight-second dwell and cancels it offscreen or while paused',t=>{
  const timers=new Map();
  t.mock.method(global,'setTimeout',(fn,ms)=>{timers.set(fn,ms);return fn});
  t.mock.method(global,'clearTimeout',k=>timers.delete(k));
  for(const [active,paused,reduced,target] of [[false,false,false,0],[true,true,false,0],[true,false,true,0],[true,false,false,1]]) {
    const h=harness([0,target,paused],{reduced});
    h.run('Reel',{active,gallery:true});h.effect();
    assert.equal(timers.size,0);
  }
  const h=harness([4,4,false]);
  h.run('Reel',{active:true,gallery:true});const cleanup=h.effect();
  assert.deepEqual([...timers.values()],[8000]);
  [...timers.keys()][0]();assert.equal(h.state[1],0);cleanup();
  assert.equal(timers.size,0);
});
test('Manual navigation wraps and pauses. Rapid taps move from the pending picture.',()=>{
  const h=harness([0,0,false]);
  const items=nodes(h.run('Reel',{active:true,gallery:true}));
  const press=name=>items.find(el=>el.props.accessibilityLabel===name).props.onPress();
  press('Previous picture'); assert.deepEqual(h.state,[0,4,true]);
  press('Next picture');press('Next picture');assert.deepEqual(h.state,[0,1,true]);
  const next=nodes(h.run('Reel',{active:true,gallery:true}));
  next.find(el=>el.props.pending===true).props.done();
  next.find(el=>el.props.accessibilityLabel==='Resume slideshow').props.onPress();
  assert.deepEqual(h.state,[1,1,false]);
});
test('A replacement waits for image load, completes without animation when reduced and ignores cancelled fades',()=>{
  let commits=0, ended, stopped=false;
  const rn={...RN,Animated:{...RN.Animated,timing:()=>({start:f=>{ended=f},stop:()=>{stopped=true}})}};
  const h=harness([],{rn});
  const props={source:3,classic:false,pending:true,motion:true,done:()=>commits++};
  const first=h.run('Picture',props);h.effect();assert.equal(ended,undefined);
  first.props.children.props.onLoad();
  h.run('Picture',props);const cancel=h.effect();assert.equal(commits,0);
  cancel();ended({finished:true});assert.equal(stopped,true);assert.equal(commits,0);
  h.run('Picture',{...props,motion:false});h.effect();assert.equal(commits,1);
});
test('Missing artwork falls back to the theme wallpaper',()=>{
  const h=harness([]);
  const props={source:3,classic:false,pending:false,motion:false,done:()=>{}};
  h.run('Picture',props).props.children.props.onError();
  assert.equal(h.run('Picture',props).props.children.props.source,'backup');
});
