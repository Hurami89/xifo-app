// Render the real Home composition in RN Web, with no network or timers.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');
const {renderToStaticMarkup} = require('react-dom/server');
const src = path.join(__dirname, '../src');
const painting = '../assets/art/home_plateau.webp';
const images=[],buttons=[];
const modules={
  'react-native':{...RN,
    Image:p=>{images.push(p);return null},
    Pressable:p=>{buttons.push(p);return React.createElement(RN.Pressable,p)}},
  'expo-constants':{expoConfig:{version:'test'}},
  'expo-linear-gradient':{LinearGradient:({children})=>children},
  './ui':{ART:{},C:{name:'dark'},F:{},T:RN.Text,Win:({children})=>children,
    Btn:()=>null,Icon:()=>null,Pic:()=>null},
  './store':{LINKS:{}},'./stink':{},'./update':{},'./Markdown':()=>null,
  './ventures/playback':{useVentureFocus:()=>false},'./data':{TABLES:[],ZONES:[]},
  [painting]:{uri:painting},
};
function load(fileName) {
  const js=ts.transpileModule(fs.readFileSync(path.join(src,fileName),'utf8'),{
    fileName,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
      jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},
  }).outputText;
  const out={};
  new Function('require','exports',js)(id=>modules[id]??require(id),out);
  return out;
}
modules['./weather/engine']=load('weather/engine.ts');
modules['./Compass']=load('Compass.tsx');
modules['./HomeBanner']=load('HomeBanner.tsx');
const NewsScreen=load('NewsScreen.tsx').default;
function render(component,props){
  images.length=buttons.length=0;
  return renderToStaticMarkup(React.createElement(component,props));
}

test('One accessible static website painting replaces the slideshow on both layouts',()=>{
  assert.ok(fs.statSync(path.join(src,painting)).size>0);
  for(const wide of [false,true]){
    const html=render(modules['./HomeBanner'].default,{wide});
    assert.match(html,/aria-label="XI Forever Offline[^"]*La Theine Plateau/);
    assert.match(html,/>XI<.*>FOREVER<.*>OFFLINE</s);
    assert.deepEqual(images.map(p=>p.source.uri),[painting]);
    assert.equal(images[0].accessible,false);
    assert.equal(buttons.length,0);
  }
});
test('Home omits Quick Play and keeps the forecast, character summary, chat and guide',()=>{
  for(const wide of [false,true]){
    const visits=[];
    const html=render(NewsScreen,{wide,active:true,top:React.createElement(RN.Text,null,'Since away'),
      goForecast:()=>visits.push('weather'),goChat:()=>visits.push('chat'),goWiki:()=>visits.push('wiki')});
    assert.deepEqual(images.map(p=>p.source.uri),[painting]);
    assert.doesNotMatch(html,/Quick play|View all|slideshow|(?:Next|Previous) picture/i);
    assert.equal(html.split('Since away').length,2);
    assert.ok(html.includes('Game kit'));
    buttons.find(p=>p.accessibilityLabel?.includes('Open weather')).onPress();
    buttons.find(p=>p.accessibilityHint==='Open Stinkshell chat').onPress();
    buttons.find(p=>p.accessibilityLabel==='The Hub guide').onPress();
    assert.deepEqual(visits,['weather','chat','wiki']);
  }
});
