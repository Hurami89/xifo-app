// node --test tests/squad-live.test.cjs. No account, network or game needed.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), ts = require('typescript');
const jobs = ['WAR', 'WHM', 'THF'];
const mate = {slot: 2, id: 2345, name: 'Mira', main: 'WHM', sub: 'NONE'};
const list = {kind: 'list'};
const create = {kind: 'new', name: 'Mira', job: 'WHM'};
const packets = (...lines) => ({answers: lines.map((s,i) => [i + 1, '9001\t' + s])});
const saved = packets('MATE|2|2345|Mira|WHM|NONE', 'MATES|OK', '.');
const source = name => fs.readFileSync(path.resolve(__dirname, '../src/', name), 'utf8');
function compile(name, modules, timer, now) {
  const js = ts.transpileModule(source(name), {fileName:name, compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,
  }}).outputText;
  const exports = {};
  new Function('require','exports','setTimeout','Date',js)(key => modules[key], exports, timer, {now});
  return exports;
}

function harness(...answers) {
  let clock=0, seq=0, alive=true;
  const calls=[], status=[];
  const api=compile('squadLink.ts',{
    './armory':{JOBS:jobs,call:async (endpoint,body) => {
      assert.equal(endpoint,'/gambits/talk');
      calls.push(body);
      const reply=answers.shift();
      return typeof reply === 'function' ? reply() : reply;
    }},
    'expo-crypto':{getRandomBytes:n=>new Uint8Array(n).fill(++seq)},
  },(resolve,ms)=>{ clock+=ms; resolve(); },()=>clock);
  return {calls, status, api, cancel(){alive=false;},
    run:(action=list)=>api.squadRequest('Hero',action,()=>alive,msg=>status.push(msg))};
}

test('only supported commands carry the slot and mate ID', () => {
  const {api:{squadLine}}=harness();
  assert.equal(squadLine(list),'squadmates list');
  assert.equal(squadLine(create),'squadmates new Mira WHM');
  assert.equal(squadLine({kind:'job', mate,job:'WAR'}),'squadmates job 2 2345 WAR');
  assert.equal(squadLine({kind:'sub',mate,job:'THF'}),'squadmates sub 2 2345 THF');
  assert.equal(squadLine({kind:'sub',mate,job:'NONE'}),'squadmates sub 2 2345 none');
  assert.equal(squadLine({kind:'rename',mate,name:'Rune'}),'squadmates rename 2 2345 Rune');
  for(const bad of [{...create,name:'Me'}, {...create,name:'My Name'}, {...create,job:'WAR 75'},
      {kind:'delete'}, {kind:'job',mate:{...mate,id:-2},job:'WAR'}, {kind:'sub',mate:{...mate,slot:19},job:'NONE'}]) {
    assert.throws(()=>squadLine(bad));
  }
});

test('a successful mutation returns the actual game roster and is sent only once',async()=>{
  const h=harness({answers:[],waiting:1}, {answers:[saved.answers[0]]}, saved, packets('MATES|OK','.'));
  assert.deepEqual(await h.run(create),[mate]);
  assert.deepEqual(await h.run(),[]);
  assert.deepEqual(h.calls.map(x=>x.lines),[['squadmates new Mira WHM'],[],[],['squadmates list']]);
  assert.deepEqual(h.calls.map(x=>x.after),[0,0,1,0]);
  assert.ok(h.calls.every(x=>x.char==='Hero' && /^[a-zA-Z0-9]{6,32}$/.test(x.sid)));
  assert.equal(h.calls[0].sid,h.calls[2].sid);
  assert.notEqual(h.calls[0].sid,h.calls[3].sid);
  assert.match(h.status[0],/pick up/);
});

test('reject missing or mixed answers without showing a partial roster',async()=>{
  for(const out of [packets('.'),packets('MATE|2|x|Mira|WHM|NONE','MATES|OK','.'),
      packets('MATE|2|34|Mira|WHM|NONE','MATE|2|38|Bob|THF|NONE','MATES|OK','.'),
      {answers:[[1,'4\tMATES|OK'],[2,'5\t.']]}, {answers:[[2,'4\tMATES|OK'],[3,'4\t.']]}]) {
    await assert.rejects(harness(out).run(), /incomplete/);
  }
});

test('offline, refused, unpaired and uncertain deliveries never produce another change',async()=>{
  for(const [reply,message] of [[packets('!offline'),/Log in as Hero/], [packets('!refused Slot changed','.'),/Slot changed/],
      [{answers:[],refused:['squadmates new Mira WHM']}, /declined/], [{unpaired:true}, /Pair this device/],
      [{error:'No connection'},/may still go through/]]) {
    const h=harness(reply);
    await assert.rejects(h.run(create),message);
    assert.equal(h.calls.length,1);
  }
});

test('requests time out with no retries and character changes invalidate the previous reply',async()=>{
  const h=harness(...Array(60).fill({answers:[],waiting:1}));
  await assert.rejects(h.run(create), /Refresh before trying again/);
  assert.equal(h.calls.filter(c=>c.lines.length).length,1);
  const switched=harness(()=>{switched.cancel();return saved;});
  assert.equal(await switched.run(),null);
  assert.equal(switched.calls.length,1);
  assert.match(source('MeScreen.tsx'), /<SquadPage key=\{c.name\} c=\{c\}/);
});

// Exercise the real native editor callbacks with local hook state and an injected game response.
function screen() {
  const state = new Map(), requests=[];
  let cells, cursor, buttons, input;
  function useState(initial) {
    const at=cursor++, store=cells;
    if(!(at in store)) store[at]=initial;
    return [store[at],value=>{store[at]=value;}];
  }
  const react={useState,useRef:value=>useState({current:value})[0],useEffect:()=>{}};
  function jsx(component,props) {
    if(typeof component==='function') {
      if(!state.has(component)) state.set(component,[]);
      cells=state.get(component);cursor=0;
      return component(props);
    }
    if(props.onPress && !props.disabled) buttons[props.label || props.accessibilityLabel]=props.onPress;
    if(props.onChangeText) input=props.onChangeText;
  }
  const {default:Editor}=compile('SquadEditor.tsx', {
    'react/jsx-runtime':{jsx,jsxs:jsx},react,
    'react-native':{StyleSheet:{create:s=>s}},'./ui':{F:{},C:{}},'./armory':{JOBS:jobs},
    './squadLink':{validName:harness().api.validName,squadRequest:async (char,action)=>{
      assert.equal(char,'Hero');
      requests.push(action);
      return action.kind==='list'?[]:[mate];
    }}
  });
  function draw(){
    if(!state.has(Editor)) state.set(Editor,[]);
    cells=state.get(Editor);cursor=0;buttons={};input=null;
    Editor({char:'Hero'});
    if(!buttons.Cancel) for (const key of state.keys()) if(key!==Editor) state.delete(key);
    return buttons;
  }
  return {requests,draw,name:s=>{draw();input(s);},press:async label=>{
    const action=draw()[label];
    assert.ok(action,'Missing button '+label);
    await action();draw();
  }};
}

test('live controls create, cancel and edit with a stable target',async()=>{
  const ui=screen();
  await ui.press('Refresh squad');
  await ui.press('New squad mate');
  assert.equal(ui.draw()['Create mate'],undefined);
  ui.name('Mira');
  await ui.press('WHM');
  const send=ui.draw()['Create mate'];
  send(); send();
  await Promise.resolve();
  assert.deepEqual(ui.requests,[list,create]);
  await ui.press('Edit Mira');
  await ui.press('Rename');
  ui.name('Rune');
  await ui.press('Cancel');
  assert.equal(ui.requests.length,2);
  await ui.press('Edit Mira');
  await ui.press('Support job');
  assert.equal(ui.draw().WHM,undefined);
  await ui.press('THF');
  await ui.press('Save job');
  assert.deepEqual(ui.requests.at(-1),{kind:'sub',mate,job:'THF'});
});
