// Render the real Play grid and invoke its game callbacks. No timers or audio session.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');
const {renderToStaticMarkup} = require('react-dom/server');
const src = path.resolve(__dirname, '../src');
const deck = '../assets/art/adventure-deck.png';
const stable = '../assets/stable/tile.png';
const images=[],buttons=[],opened=[];
let width,fontScale;
const stubs = {
  'react-native': {...RN, useWindowDimensions:()=>({width,fontScale}),
    Image:p=>{images.push(p);return null},
    Pressable:p=>{buttons.push(p);return React.createElement(RN.Pressable,p)}},
  'expo-linear-gradient': {LinearGradient:({children})=>children},
  './ui': {C:{name:'dark'},F:{},T:RN.Text},
  './scenery': {useSceneryMotion:active=>({motion:active})},
  [deck]:{uri:deck},
  [stable]:{uri:stable},
};
const fileName=path.join(src,'PlayHub.tsx');
const js=ts.transpileModule(fs.readFileSync(fileName,'utf8'),{
  fileName,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
    jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},
}).outputText;
const app={};
new Function('require','exports',js)(id=>stubs[id]??require(id),app);
function render(w,scale=1,active=false) {
  width=w;fontScale=scale;
  images.length=buttons.length=opened.length=0;
  return renderToStaticMarkup(React.createElement(app.default,{wide:w>=940,active,open:id=>opened.push(id)}));
}

test('All eight activities open their own games. Gambits keeps Test and VanaSync lives elsewhere',()=>{
  const ids=['vent','fish','craft','stable','tm','cb','gb','wx'];
  assert.deepEqual(app.GAMES.map(g=>g.id),ids);
  for(const [w,scale] of [[320,1],[390,1],[560,1.4],[1100,1]]){
    const html=render(w,scale);
    assert.ok(!html.includes('VanaSync'));
    assert.deepEqual(buttons.map(b=>b.accessibilityRole),ids.map(()=>'button'));
    assert.deepEqual(buttons.map(b=>b.accessibilityLabel),
      app.GAMES.map(g=>g.label+'. '+g.sub+(g.id==='gb'?'. Test':'')));
    for(const b of buttons)b.onPress();
    assert.deepEqual(opened,ids);
  }
});
test('Each activity renders its assigned pixel art, including the new stable cover',()=>{
  assert.ok(fs.statSync(path.join(src,deck)).size>0);
  assert.ok(fs.statSync(path.join(src,stable)).size>0);
  for(const w of [320,390,1100]){
    render(w);
    assert.equal(images.length,8);
    // Infer the column and row from each actual crop, allowing a small bleed inset.
    const frames=images.map(image=>{
      assert.equal(image.accessible,false);
      const s=RN.StyleSheet.flatten(image.style);
      assert.equal(s.imageRendering,'pixelated');
      if (image.source.uri===stable) return 'stable';
      assert.equal(image.source.uri,deck);
      const col=-parseFloat(s.left)*2/parseFloat(s.width);
      const row=-parseFloat(s.top)*4/parseFloat(s.height);
      assert.ok(Math.abs(col-Math.round(col))<.02 && Math.abs(row-Math.round(row))<.02);
      return 2*Math.round(row)+Math.round(col);
    });
    assert.deepEqual(frames,[2,0,1,'stable',3,4,5,6]);
  }
});
test('Reduced motion keeps press feedback without moving the card',()=>{
  for(const active of [false,true]){
    render(390,1,active);
    const pressed=RN.StyleSheet.flatten(buttons[0].style({pressed:true}));
    if(active)assert.ok(pressed.transform.some(t=>t.scale<1));
    else {assert.equal(pressed.transform,undefined);assert.ok(pressed.opacity<1)}
  }
});
