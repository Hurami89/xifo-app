const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),ts=require('typescript');
const RN=require('react-native-web'), React=require('react');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const source=p=>fs.readFileSync(path.join(__dirname,'../src',p),'utf8');
function compile(p,modules,fetch) {
  const js=ts.transpileModule(source(p),{fileName:p,compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true
  }}).outputText;
  const exports={};
  new Function('require','exports','fetch',js)(id=>modules[id]??require(id),exports,fetch);
  return exports;
}
function fixture() {
  const written=[], finish=[], cells=[];
  let pending, cursor, cleanup;
  const wait=new Promise(resolve=>{pending=resolve});
  const useState=v=>{
    const i=cursor++;
    if(!(i in cells))cells[i]=typeof v==='function'?v():v;
    return [cells[i],next=>{cells[i]=next}];
  };
  const r={...React,useState,useRef:v=>useState({current:v})[0],useEffect:fn=>{if(!cleanup)cleanup=fn()}};
  const exports=compile('Compass.tsx',{
    'react':r,'react-native':RN, 'expo-linear-gradient':{LinearGradient:'gradient'},
    './ui':{C:{name:'dark'},F:{}},'./PlayHub':{GAMES:['fish','craft','vent','tm','cb','gb','wx'].map(id=>({id}))},
    './scenery':{},'./ventures/playback':{},'./weather/engine':{},
    './store':{
      getJSON:k=>{assert.equal(k,'app.recentPlay');return wait},
      setJSON:(k,v)=>new Promise(resolve=>{assert.equal(k,'app.recentPlay');written.push(v);finish.push(resolve)})
    }
  });
  return {quick:exports.quickList,render:()=>{cursor=0;return exports.useQuickPlay()},pending,written,finish};
}
test('Quick play shows three distinct valid destinations even after malformed storage',()=>{
  const {quick}=fixture();
  for(const input of [null,{},'tm',42,[],[true,12,'gone']])assert.deepEqual(quick(input),['vent','fish','craft']);
  assert.deepEqual(quick(['vs','vs','wx',null,'tm','craft']),['vs','wx','tm']);
});
test('Reopen a valid local list without automatically writing to storage',async()=>{
  const f=fixture();f.render();f.pending(['cb','wx']);await tick();
  assert.deepEqual(f.render().items,['cb','wx','vent']);assert.deepEqual(f.written,[]);
});
test('An early tap wins over delayed storage and consecutive game choices stay ordered',async()=>{
  const f=fixture();
  f.render().remember('tm');f.render().remember('vs');f.pending(['wx','gb']);await tick();
  assert.deepEqual(f.render().items,['vs','tm','vent']);
  assert.deepEqual(f.written,[['tm','vent','fish']]);
  f.finish.shift()();await tick();
  assert.deepEqual(f.written[1],['vs','tm','vent']);
  f.finish.shift()();await tick();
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
