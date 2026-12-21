// Render the actual Play grid without mounting navigation, timers or a music session.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');
const {renderToStaticMarkup} = require('react-dom/server');
const base = path.resolve(__dirname, '..');
const modules = new Map();
const asset = name => {
  const file = path.resolve(base, 'src', name);
  assert.ok(fs.statSync(file).size > 0, name);
  return {uri:path.relative(base,file).split(path.sep).join('/')};
};
let images, width;
const stubs = {
  'react-native': {...RN, useWindowDimensions:()=>({width,fontScale:1}),
    Image:props=>{images.push(props);return null;}},
  'expo-linear-gradient': {LinearGradient:({children})=>children},
  './ui': {C:{name:'dark',titleGrad:['navy','blue']},F:{},T:RN.Text},
  './ventures/playback': {useVentureFocus:()=>false},
  './vanasync/StationMark': {StationMark:()=>React.createElement('span',null,'Station logo')},
};
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const js = ts.transpileModule(fs.readFileSync(path.join(base,'src',file),'utf8'),{
    fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
      jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},
  }).outputText;
  const output={};
  new Function('require','exports',js)(id=>{
    if (id.startsWith('../assets/')) return asset(id);
    if (id==='./scenery') return load('scenery.ts');
    return stubs[id] ?? require(id);
  },output);
  modules.set(file,output);
  return output;
}
const {default:PlayHub, GAMES}=load('PlayHub.tsx');
const {gameViews}=load('scenery.ts');
function render(gallery,listening=false) {
  images=[];
  return renderToStaticMarkup(React.createElement(PlayHub,{gallery,listening,active:false,open(){},openRadio(){}}));
}

test('Every Play activity has a distinct full-bleed screenshot, including Cards, Crystal Boy and VanaSync',()=>{
  const activities=[GAMES[0].id,'vs',...GAMES.slice(1).map(g=>g.id)];
  const expected=activities.map(id=>gameViews[id].uri);
  assert.equal(new Set(expected).size,activities.length);
  for(const file of expected)assert.match(file,/^assets\/scenery\/[\w-]+\.jpg$/);
  for(width of [320,390,560]){
    const markup=render(true,true);
    assert.deepEqual(images.map(image=>image.source.uri),expected);
    assert.ok(images.every(image=>image.resizeMode==='cover' && image.accessible===false));
    assert.match(markup,/VanaSync\. Radio, albums and podcasts\. Playing/);
    assert.doesNotMatch(markup,/Station logo/);
  }
});

test('Classic art and the station record remain available without image overlap',()=>{
  width=390;
  const classic=render(false);
  assert.match(classic,/Station logo/);
  assert.ok(images.some(image=>image.source.uri.endsWith('tile_tm.png')));
  assert.ok(images.some(image=>image.source.uri.endsWith('tile_cb.png')));
  assert.ok(images.every(image=>!image.source.uri.includes('/scenery/')));
  assert.doesNotMatch(render(true),/Station logo/);
});
