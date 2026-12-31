// Exercise the actual planner without an account, timer or network request.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const fileName = path.join(__dirname, '../src/VenturesScreen.tsx');
const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {fileName, compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
}}).outputText;

async function planner() {
  const state = [], sent = [], mod = {};
  const mate = {name:'Rein', slot:2, job:1, race:1, level:22, jobRef:'abc'};
  const camp = {id:'camp', title:'Test camp', lo:18, hi:24, solo:false, spot:'Bridge', mobs:[]};
  const snapshot = {now:100, roster:[{name:'Lyra', mates:[mate, {...mate, slot:5, name:'Miri'}]}],
    ventures:[], camps:[camp], hours:[1,2,4], expPerHour:3200};
  let pos, controls, refresh, text;
  function useState(initial) {
    const i = pos++;
    if (!(i in state)) state[i] = initial;
    return [state[i], x => {state[i] = typeof x === 'function' ? x(state[i]) : x}];
  }
  function jsx(_, props) {
    if (props.onRefresh) refresh = props.onRefresh;
    if (props.onPress) controls[props.label || props.accessibilityLabel] = props;
    text += [props.children].flat().filter(x => typeof x === 'string' || typeof x === 'number').join('');
  }
  const mocks = {
    react:{useState, useRef:initial=>useState({current:initial})[0], useMemo:fn=>fn(), useCallback:fn=>fn, useEffect:()=>{}},
    'react/jsx-runtime':{jsx, jsxs:jsx}, 'react-native':{StyleSheet:{create:x=>x}},
    './ui':{F:{}}, './theme':{TH:{}}, './armory':{JOBS:['WAR']},
    './ventures/visuals':{jobColor:{}}, './ventures/playback':{useVentureFocus:x=>x},
    './sfx':{useMusic(){},sfx(){}},
    './ventures/api':{fetchState:async()=>structuredClone(snapshot), newVentureId:()=> 'id',
      start:async body=>{sent.push(body); return {}}},
  };
  new Function('require','exports',js)(id=>mocks[id]||{},mod);
  function draw() {
    pos = 0; controls = {}; text = '';
    mod.default({});
    return {controls, text};
  }
  function press(label) {
    const action = draw().controls[label];
    assert.ok(action && !action.disabled, label);
    return action.onPress();
  }
  draw();
  await refresh();
  return {snapshot, draw, press, sent, refresh};
}

test('Venture review uses the selected duration, live EXP rate and squad. Only confirmation sends once',async()=>{
  const p = await planner();
  p.press('Rein, WAR, level 22'); p.press('Miri, WAR, level 22'); p.press('4 hours');
  assert.match(p.draw().text, /2 of 2 selected/);
  assert.equal(p.draw().controls['4 hours'].accessibilityState.checked,true);
  assert.match(p.draw().text, /12,800 EXP per squad member/);
  p.press('Review venture');
  assert.match(p.draw().text, /12,800/);
  p.press('Edit plan');
  p.press('Miri, WAR, level 22');
  p.press('Review venture');
  assert.equal(p.sent.length,0);
  const confirm = p.draw().controls['Send them off'].onPress;
  await Promise.all([confirm(),confirm()]);
  assert.deepEqual(p.sent,[{id:'id',char:'Lyra',slots:[2],camp:'camp',hours:4}]);
});

test('A poll can keep the same review, but a new mate, missing camp or duration invalidates it',async()=>{
  for (const update of [
    s=>{s.roster[0].mates[0].jobRef='replacement'}, s=>{s.camps=[]}, s=>{s.hours=[4]},
    s=>{s.expPerHour=5000}, s=>{s.roster[0].mates=[]},
  ]) {
    const p = await planner();
    p.press('Rein, WAR, level 22');
    p.press('Review venture');
    p.snapshot.now++;
    await p.refresh();
    assert.ok(p.draw().controls['Send them off']);
    update(p.snapshot);
    await p.refresh();
    assert.equal(p.draw().controls['Send them off'],undefined);
    assert.deepEqual(p.sent,[]);
  }
});
