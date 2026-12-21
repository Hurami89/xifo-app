const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');

// Exercise the player's effects with real RN Web timings and a manual frame clock.
// Only the test module exposes the private components.
const file = path.resolve(__dirname,'../src/vanasync/VanaSync.tsx');
const js = ts.transpileModule(fs.readFileSync(file,'utf8')+'\nexport {Vinyl,usePlayerMotion};',{
  fileName:file, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
    jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},
}).outputText;
function player(hooks,services={}) {
  const e = {};
  new Function('require','exports',js)(id => {
    if (id === 'react') return {...React,...hooks};
    if (id === 'react-native') return {...RN,...services};
    if (id === 'react/jsx-runtime') return require(id);
    if (id === '../ui') return {F:{},C:{}};
    return {};
  },e);
  return e;
}

test('vinyl turns clockwise at 33⅓ RPM, holds on Pause and continues from that angle',t => {
  let now = 0, effect;
  const frames = new Set(), value = {current:new RN.Animated.Value(0)};
  t.mock.method(Date,'now',()=>now);
  global.requestAnimationFrame = fn => { frames.add(fn); return fn; };
  global.cancelAnimationFrame = fn => frames.delete(fn);
  t.after(()=>{ delete global.requestAnimationFrame; delete global.cancelAnimationFrame; });
  function advance(ms) {
    now += ms;
    const callbacks = [...frames]; frames.clear();
    callbacks.forEach(fn=>fn());
  }
  const {Vinyl} = player({useRef:()=>value,useEffect:fn=>{effect=fn;},useMemo:fn=>fn()});
  const disc = Vinyl.type({size:100,spinning:true});
  const angle = () => disc.props.style.transform[0].rotate.__getValue();
  const pause = effect();
  advance(450); assert.equal(angle(),'90deg');
  pause(); assert.equal(frames.size,0);
  advance(5000); assert.equal(angle(),'90deg');
  const stop = effect();
  assert.equal(angle(),'90deg');
  advance(450); assert.equal(angle(),'180deg');
  advance(900); advance(450); assert.equal(angle(),'90deg');
  stop(); assert.equal(frames.size,0);
});

test('motion requires full player, foreground and an explicit motion preference',async () => {
  let allowed = false, start, read, removed = 0;
  const listeners = {};
  const addEventListener = (name,fn) => {listeners[name]=fn;return {remove:()=>removed++};};
  const {usePlayerMotion} = player({
    useState:()=>[allowed,v=>{allowed=v;}],useEffect:fn=>{start=fn;},
  },{
    AppState:{currentState:'active',addEventListener},
    AccessibilityInfo:{addEventListener,isReduceMotionEnabled:()=>new Promise(resolve=>{read=resolve;})},
  });
  assert.equal(usePlayerMotion(true),false);
  const cleanup = start();
  listeners.reduceMotionChanged(true);
  read(false); await Promise.resolve(); // A stale preference read must not re-enable motion.
  assert.equal(usePlayerMotion(true),false);
  listeners.reduceMotionChanged(false);
  assert.equal(usePlayerMotion(true),true);
  assert.equal(usePlayerMotion(false),false);
  listeners.change('background'); assert.equal(usePlayerMotion(true),false);
  listeners.change('active'); assert.equal(usePlayerMotion(true),true);
  cleanup(); assert.equal(removed,2);
});
