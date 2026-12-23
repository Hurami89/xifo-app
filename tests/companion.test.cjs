const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),ts=require('typescript');
const RN=require('react-native-web'), React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const source=p=>fs.readFileSync(path.join(__dirname,'../src',p),'utf8');
function compile(p,modules,fetch) {
  const js=ts.transpileModule(source(p),{fileName:p,compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true
  }}).outputText;
  const exports={};
  new Function('require','exports','fetch',js)(id=>modules[id]??require(id),exports,fetch);
  return exports;
}
// Drive actual Desktop callbacks without mounting network, persistence or audio effects.
function desktop(width) {
  const state=[];
  let cursor;
  function useState(value) {
    const i=cursor++;
    if(!(i in state))state[i]=typeof value==='function'?value():value;
    return [state[i],next=>{state[i]=typeof next==='function'?next(state[i]):next}];
  }
  const modules={
    react:{...React,useState,useRef:value=>useState({current:value})[0],useEffect:()=>{},useCallback:fn=>fn},
    'react-native':{...RN,useWindowDimensions:()=>({width,height:800,fontScale:1})},
    'react-native-safe-area-context':{useSafeAreaInsets:()=>({left:0,right:0,top:0,bottom:0})},
    'expo-linear-gradient':{LinearGradient:'gradient'},'expo-status-bar':{StatusBar:'status'},
    './theme':{TH:{name:'dark',titleFont:'Cinzel'}},'./ui':{ART:{},F:{},T:'text',IconBtn:'IconBtn'},
    './CrystalNav':{CrystalTab:'CrystalTab',CrystalSeg:'CrystalSeg'},
    './sfx':{useSound:()=>({})},'./scenery':{useSceneryMotion:()=>({motion:false})},
    './PlayHub':{GAMES:[{id:'wx',label:'Weather'}]},
    './MarketScreen':{SIDES:[{id:'bags',label:'My bags'},{id:'ah',label:'Auction House'}]},
  };
  // Leave child screens as named elements so their mounted instances and props are observable.
  const Desktop=compile('Desktop.tsx',new Proxy(modules,{
    get:(m,id)=>m[id]??(id.startsWith('.')?id:undefined)
  })).default;
  function nodes(n) {
    if(Array.isArray(n))return n.flatMap(nodes);
    return n?.props?[n,...nodes(n.props.children)]:[];
  }
  function draw(){
    cursor=0;
    const entries=nodes(Desktop());
    const all=type=>entries.filter(n=>n.type===type).map(n=>n.props);
    const one=type=>{const found=all(type);assert.equal(found.length,1,type);return found[0]};
    const tabs=all('CrystalTab');
    assert.deepEqual(tabs.map(t=>t.id),['home','play','market','chat','me']);
    assert.ok(tabs.every(t=>t.wide===(width>=940) && t.motion===false));
    assert.equal(tabs.filter(t=>t.selected).length,1);
    return {all,one,selected:tabs.find(t=>t.selected).id,go:id=>tabs.find(t=>t.id===id).onPress()};
  }
  return draw;
}
test('Chat and VanaSync share the menu. Only an explicit visit starts a single player',()=>{
  for(const width of [360,1100]){
    const draw=desktop(width);
    assert.equal(draw().all('./vanasync/VanaSync').length,0);
    draw().one('./NewsScreen').goChat();
    const chat=draw();
    assert.equal(chat.selected,'chat');
    chat.one('./ChatScreen');
    const menu=chat.one('CrystalSeg');
    assert.equal(menu.value,'chat');
    assert.deepEqual(menu.items.map(i=>i.id),['chat','vs']);
    assert.equal(chat.all('./vanasync/VanaSync').length,0);
    menu.onChange('vs');
    const radio=draw();
    radio.one('./ChatScreen');
    assert.equal(radio.selected,'chat');
    assert.equal(radio.one('CrystalSeg').value,'vs');
    assert.equal(radio.one('./vanasync/VanaSync').expanded,true);
    assert.equal(radio.one('./vanasync/VanaSync').showBar,false);
    radio.one('CrystalSeg').onChange('chat');
    assert.equal(draw().one('CrystalSeg').value,'chat');
    assert.equal(draw().one('./vanasync/VanaSync').expanded,false);
    draw().one('CrystalSeg').onChange('vs');
    draw().go('home');
    assert.equal(draw().one('./vanasync/VanaSync').expanded,false);
    assert.equal(draw().one('./NewsScreen').active,true);
  }
});
test('Home and Market keep separate menu selections. Forecast still opens Weather in Play',()=>{
  const draw=desktop(390);
  const home=draw().one('CrystalSeg');
  assert.deepEqual(home.items.map(x=>x.id),['home','wiki','world']);
  home.onChange('wiki');
  assert.equal(draw().one('./NewsScreen').active,false);
  draw().go('market');
  assert.equal(draw().one('CrystalSeg').value,'bags');
  draw().one('CrystalSeg').onChange('ah');
  assert.equal(draw().one('CrystalSeg').value,'ah');
  draw().go('home');
  assert.equal(draw().one('CrystalSeg').value,'wiki');
  draw().go('home');
  draw().one('./NewsScreen').goForecast();
  const game=draw();
  assert.equal(game.selected,'play');
  assert.ok(game.all('text').some(t=>t.children==='Weather'));
  game.all('IconBtn').find(b=>b.label==='Back to the games').onPress();
  assert.ok(draw().all('text').some(t=>t.children==='Play'));
  assert.equal(draw().all('./vanasync/VanaSync').length,0);
});
test('Crystal tabs and segments keep their labels, selection and reduced-motion behavior in all themes',()=>{
  const TH={name:'dark'},buttons=[],events=[];
  const animate=(_,options)=>({start:()=>events.push(options.toValue)});
  const {CrystalSeg,CrystalTab}=compile('CrystalNav.tsx',{
    'react-native':{...RN,Animated:{...RN.Animated,timing:animate,spring:animate},
      Pressable:p=>{buttons.push(p);return React.createElement(RN.Pressable,p)}},
    'expo-linear-gradient':{LinearGradient:({children})=>children},
    './theme':{TH},'./ui':{F:{},Icon:()=>null,T:RN.Text},
  });
  const items=[{id:'chat',label:'Stinkshell'},{id:'vs',label:'VanaSync'}];
  const h=React.createElement;
  for(const name of ['dark','online','aero','vanadiel']){
    TH.name=name;
    for(const motion of [false,true]){
      buttons.length=events.length=0;
      const visits=[];
      const html=renderToStaticMarkup(h(React.Fragment,null,
        h(CrystalTab,{id:'chat',label:'Chat',icon:'chat',selected:true,live:true,wide:false,motion,onPress:()=>visits.push('tab')}),
        h(CrystalSeg,{items,value:'chat',motion,onChange:id=>visits.push(id)})));
      assert.ok(html.includes('role="tablist"'));
      assert.deepEqual(buttons.map(b=>[b.accessibilityLabel,b['aria-selected']]),
        [['Chat',true],['Stinkshell',true],['VanaSync',false]]);
      for(const b of [buttons[0],buttons[2]]){
        assert.equal(b.accessibilityRole,'tab');
        b.onPressIn();b.onPressOut();b.onPress();
      }
      assert.deepEqual(visits,['tab','vs']);
      if(motion)assert.ok(events[0]<1&&events[1]===1&&events[2]<1&&events[3]===1);
      else assert.deepEqual(events,[]);
    }
  }
});
const update=(os,fetch,links)=>compile('update.ts',{
  'react-native':{Platform:{OS:os},Linking:{openURL:async url=>{links.push(url)}}},
  'expo-constants':{expoConfig:{version:'2.2.9'}}, './store':{appReleasesApi:()=>'/releases'}
},fetch);
test('iPhone and web clients neither fetch Android release data nor launch a stale APK link',async()=>{
  for(const os of ['ios','web']){
    let requests=0;
    const links=[],mod=update(os,async()=>{requests++},links);
    assert.equal(await mod.checkUpdate(),null);
    await mod.installUpdate({tag:'v3.1.0',url:'https://example.invalid/xifo.apk'});
    assert.equal(requests,0);assert.deepEqual(links,[]);
  }
  assert.match(source('NewsScreen.tsx'),/Platform\.OS === 'android' \? getText\(appReleasesApi\(\)\) : null/);
  assert.match(source('Desktop.tsx'),/Platform\.OS === 'android' \? \(\s*<View[^]*?Check for updates/);
});
test('Android keeps the APK update path',async()=>{
  const mod=update('android',async()=>({ok:true,json:async()=>({tag_name:'v3.0.0',assets:[
    {name:'xifo-web.tar.gz'},{name:'XIFO.apk',browser_download_url:'/xifo.apk'}
  ]})}),[]);
  assert.deepEqual(await mod.checkUpdate(),{tag:'v3.0.0',url:'/xifo.apk'});
});
test('Home and Weather agree at day and moon boundaries',()=>{
  const engine=compile('weather/engine.ts',{'./data':{TABLES:[],ZONES:[]}});
  for(let i=0;i<84;i++){
    const boundary=engine.dayStartMs(i);
    assert.equal(engine.vanaClock(boundary-1).dayNo,i-1);
    assert.deepEqual(engine.vanaClock(boundary),{dayNo:i,hour:0,minute:0,weekday:i%8});
    const moon=engine.moonOf(i);assert.ok(moon.pct>=0 && moon.pct<=100 && moon.name);
    const next=engine.vanaClock(boundary+2401);
    assert.equal(next.minute,1);
  }
  assert.match(source('Compass.tsx'),/from '\.\/weather\/engine'/);
});
