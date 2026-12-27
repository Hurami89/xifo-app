// Run with node --test tests/stable.test.cjs. No real owner key or game needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), rn = require('react-native-web');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '../src');
function source(name, stubs = {}, extra = '') {
  const fileName = path.join(root, name);
  const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8') + extra, { fileName,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const out = {};
  new Function('require', 'exports', js)(id => {
    if (id in stubs) return stubs[id];
    if (id === './names.json') return require(path.join(root,'stable/names.json'));
    if (id === './motion.json') return require(path.join(root,'stable/motion.json'));
    if (/\.(png|jpg|webp)$/.test(id)) return { uri: id };
    return id === 'react-native' ? rn : require(id);
  }, out);
  return out;
}
const r = source('stable/raising.ts');
const bird = { name:'Rider', id:17, last:10, created:1700000000, at:1700345600, dayLength:86400, day:5,
  stage:2, firstName:'Chocobo', lastName:'Chocobo', color:2, location:1, sex:0, conditions:0,
  energy:90, hunger:104, affection:255, carePlan:0x23715470, lockedPlan:2,
  foods:[{id:4545,name:'Gysahl Greens',count:1},{id:2197,name:'Chocotonic',count:1}] };

test('The raising pace, stage and new day are the game’s, including the exact report boundary', () => {
  for (const length of [86400,27648,3456]) {
    const b = {...bird,dayLength:length};
    const due = b.created + b.day * length;
    assert.equal(r.untilReport(b,due-1),1);
    assert.equal(r.untilReport(b,due),0);
    assert.equal(b.day,5);
  }
  assert.deepEqual(Array.from({length:8},(_,i)=>r.artStage(i)),
    ['empty','egg','chick','adolescent','adult','adult','adult','adult']);
  assert.equal(r.birdName(bird),'Little chick');
  assert.equal(r.birdName({...bird,firstName:'Sun',lastName:'Star'}),'SunStar');
});

test('Care slots use the game’s byte order and seven-day fallback, with stage-specific offers', () => {
  assert.deepEqual(r.schedule(bird.carePlan),[{days:2,plan:3},{days:7,plan:1},{days:5,plan:4},{days:7,plan:0}]);
  assert.deepEqual(r.schedule(0),Array(4).fill({days:7,plan:0}));
  assert.deepEqual([1,2,3,4,5,6,7].map(i => r.plansFor(i).length),[1,4,10,13,13,13,0]);
});

test('A tap sends identity and an instruction, never stats or inventory', () => {
  const action = r.care('plan',3,0,7);
  assert.deepEqual(r.request(bird,[],action),
    {char:'Rider',charId:17,created:bird.created,day:5,after:10,action:'plan',arg:3,slot:0,days:7});
  assert.equal(r.request(bird,[{id:11},{id:12}],action).after,12);
});

test('Queued food is reserved once, with sleeping, egg and full-bird restrictions', () => {
  const before=structuredClone(bird);
  assert.deepEqual(r.portions(bird,[r.care('feed',4545)]),[bird.foods[1]]);
  assert.deepEqual(r.portions({...bird,conditions:32},[]),[bird.foods[1]]);
  for(const state of [{stage:1},{hunger:224}]) assert.deepEqual(r.portions({...bird,...state},[]),[]);
  assert.deepEqual(r.conditions({...bird,conditions:2**20+512+32}),['Sleeping','Run away']);
  assert.deepEqual(bird,before);
});

const h = React.createElement;
const playback = {useVentureFocus:a=>a, usePlayback:()=>({running:false,time:0})};
const scene = source('stable/Scene.tsx',{'../ventures/playback':playback,
  'react-native':{...rn, Image:({source})=>h('img',{src:source.uri})}});
const gradient = {LinearGradient:({children})=>children};
const theme = source('theme.ts');
const ui = source('ui.tsx',{'./theme':theme,'expo-linear-gradient':gradient});
const desk = source('stable/Trainer.tsx',{'../ui':ui,'./raising':r});
const {BirdPanel,Growth} = source('StableScreen.tsx',{'./stable/Trainer':desk,'./stable/raising':r,'./stable/Scene':scene,
  './ui':ui,'./armory':{},'./ventures/playback':playback},'\nexport { BirdPanel, Growth };');
const draw = (changes={}, now=bird.at, waiting=[]) => renderToStaticMarkup(h(BirdPanel,{
  bird:{...bird,...changes},data:{waiting,now},active:false,sending:false,offline:false,send:()=>{},refresh:()=>{},
}));

test('The real care panel uses separate age models and offers only unlocked actions', () => {
  const egg=draw({stage:1}), chick=draw(), young=draw({stage:3}), adult=draw({stage:4});
  assert.match(egg,/Watch over the egg/);
  assert.doesNotMatch(egg,/Feed from inventory|Short walk/);
  assert.match(chick,/Short walk/);
  assert.doesNotMatch(chick,/Regular walk/);
  assert.match(young,/Regular walk/);
  assert.doesNotMatch(young,/Long walk/);
  assert.match(adult,/Long walk/);
  assert.match(adult,/Biscuit tending a blue adult/);
  assert.ok(adult.includes('/stable/biscuit.png'));
  assert.ok(!adult.includes('/craft/biscuit.png'));
  for (const [view,sheet] of [[egg,'nest'],[chick,'chick'],[young,'adolescent'],[adult,'adult']])
    assert.ok(view.includes('/stable/'+sheet+'.png'),sheet);
  const growth=renderToStaticMarkup(h(Growth,{bird:{...bird,stage:3}}));
  assert.match(growth,/Adolescent, current stage/);
  for (const age of ['nest','chick','adolescent','adult']) assert.ok(growth.includes('/stable/'+age+'.png'));
});

test('Growth lists only the adult appearance traits earned in the server progress row', () => {
  const view=(stage,a)=>renderToStaticMarkup(h(Growth,{bird:{...bird,stage,extras:[{key:'progress',a}]}}));
  assert.doesNotMatch(view(3,7), /Large talons|Full tail|Large beak/);
  assert.doesNotMatch(view(4,0), /Large talons|Full tail|Large beak/);
  assert.match(view(4,5), /Large talons\s+·\s+Large beak/);
  assert.doesNotMatch(view(4,5), /Full tail/);
  assert.match(view(6,7), /Large talons\s+·\s+Full tail\s+·\s+Large beak/);
});

test('Report and retirement gates preserve trainer visits and a queued request does not change confirmed values', () => {
  const due=bird.created + bird.day * bird.dayLength;
  assert.match(draw({},due),/Review daily report/);
  assert.doesNotMatch(draw({},due),/Short walk/);
  assert.match(draw({stage:7},due),/Visit the trainer for retirement/);
  assert.match(draw({stage:7,extras:[{key:'guard',a:5,b:4}]},due), /Retirement pending/);
  const sent=draw({},bird.at,[{...r.care('feed',4545),id:11,handed:true}]);
  assert.match(sent,/Fullness 104 of 255/);
  assert.match(sent,/At launcher/);
  assert.doesNotMatch(sent,/Gysahl Greens  ×1/);
});


test('Only positive game receipts play once, in request order, on the same bird', () => {
  const b = { ...bird, enabled:true, last:13 };
  const waiting = [r.care('feed',4545),r.care('walk',1),r.care('watch')].map((v,i)=>({...v,id:i+11,handed:true}));
  const pending = {char:b, waiting, results:[]};
  const final = {char:b,waiting:[],results:[{id:13,ok:false},{id:12,ok:true},{id:11,ok:true}]};
  assert.deepEqual(r.confirmed(pending,pending,[]),[]);
  assert.deepEqual(r.confirmed(undefined,final,[]),[]);
  assert.deepEqual(r.confirmed(pending,final,[]),waiting.slice(0,2));
  assert.deepEqual(r.confirmed(final,final,[]),[]);
  assert.deepEqual(r.confirmed(pending,{...final,char:{...b,created:71}},[waiting[0]]),[]);
  const entry = { id:11, action:'feed', arg:4545, ok:true, charId:b.id, created:b.created, stage:2 };
  assert.deepEqual(r.replay(entry,b),{id:11,action:'feed',arg:4545});
  assert.equal(r.replay({...entry,ok:false},b),undefined);
  assert.equal(r.replay(entry,{...b,stage:3}),undefined);
  assert.equal(r.replay(entry,{...b,created:71}),undefined);
});

test('Feeding and walking use the right age, background and food in reduced motion', () => {
  const {default: Scene} = source('stable/Scene.tsx',{'../ventures/playback':{...playback,
    usePlayback:()=>({time:0,reduced:true,running:false})},
    'react-native':{...rn,Image:({source})=>h('img',{src:source.uri})}});
  const still=(stage,action)=>renderToStaticMarkup(h(Scene,{stage,color:'red',visit:{id:1,action,arg:5607}}));
  for (const age of ['chick','adolescent','adult']){
    const meal=still(age,'feed'), walk=still(age,'walk');
    for(const file of ['offer','snack',age+'_bite','stall']) assert.ok(meal.includes('/stable/'+file+'.png'));
    for(const file of ['trot','horizon','verge',age+'_step','path']) assert.ok(walk.includes('/stable/'+file+'.png'));
    assert.ok(!walk.includes('/stable/stall.png'));
  }
  assert.ok(!still('egg','walk').includes('/stable/trot.png'));
});

test('Playing the same confirmed visit again starts a full new animation', () => {
  let time=0, clock, effect;
  const done=[];
  const {default: Scene}=source('stable/Scene.tsx',{
    react:{...React,useRef:value=>clock??={current:value},useEffect:fn=>{effect=fn}},
    '../ventures/playback':{useVentureFocus:()=>true,usePlayback:()=>({running:true,time,reduced:false})},
  });
  const feed={id:12,action:'feed',arg:4545};
  function tick(visit) {
    Scene({stage:'adult',color:0,visit,onPlayed:id=>done.push(id)});
    effect();
    time+=.125;
  }
  for (let n=0;n<2;n++) {
    tick(undefined);
    for(let i=0;i<32;i++)tick(feed);
    assert.equal(done.length,n);
    tick(feed);
    assert.equal(done.length,n+1);
  }
  assert.deepEqual(done,[12,12]);
});

test('Every pose and piece of scenery fits its sprite sheet on both clients', () => {
  const data=require('../src/stable/motion.json');
  const {PNG}=require('pngjs');
  for(const [file,[w,h,columns,rows,pw,ph,scale]] of Object.entries(data.sheets)){
    const art=PNG.sync.read(fs.readFileSync(path.join(root,'../assets/stable',file+'.png')));
    assert.equal(art.width/(w*columns),art.height/(h*rows),file);
    assert.ok(pw<=2048 && ph<=2048 && w*columns*scale<=pw && h*rows*scale<=ph,file);
  }
  for(const clip of Object.values(data.clips))for(const layers of clip){
    for(const [name,col,x,y] of layers){
      const key=({partner:'court',grown:'adult',rival:'adult_step',depart:'adult_step',step:'adult_step',bite:'adult_bite',shadow:'shade',bird:'adult'})[name]||name;
      const [w,h,columns,rows]=data.sheets[key];
      assert.ok(Number.isInteger(col)&&col>=0&&col<columns*rows,key);
      assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x<200&&x+w>0&&y<116&&y+h>0,key);
    }
  }
});

test('Every trainer request has a shared motion and valid frames after retirement or egg submission', () => {
  const data=require('../src/stable/motion.json');
  for (const action of Object.keys(r.SERVICES)) {
    const key=data.actions[action];
    assert.ok(data.clips[key==='feed'?'feed2':key]?.length>18,action);
    const before={...bird,enabled:true,stage:4,extras:[]};
    const next={...before,last:20};
    if(action==='egg'){before.created=0;before.stage=0;next.stage=1;}
    if(['giveup','retire','collect'].includes(action)){next.created=0;next.stage=0;}
    const w={...r.care(action,0,0,10),priorStage:action==='giveup'?2:before.stage, color:2,partner:3,id:20};
    const result={...w,stage:next.stage,created:next.created,charId:bird.id,ok:true};
    const visits=r.confirmed({char:before,waiting:[w]}, {char:next,waiting:[],results:[result]},[]);
    assert.equal(visits[0]?.action,action);
    const v=r.replay(result,next);
    assert.equal(v.action,action);
    const frame=renderToStaticMarkup(h(scene.default,{stage:r.artStage(next.stage),color:next.color,visit:v}));
    assert.match(frame,/\/stable\//);
    if(action==='buy'){
      assert.match(frame,/snack.png/);
      assert.match(frame,/stocking the basket/);
      assert.doesNotMatch(frame,/_bite.png/);
    }
    if(action==='date')assert.match(frame,/court.png/);
    if(action==='retire')assert.match(frame,/sunset.png/);
    if(action==='giveup')assert.match(frame,/chick.png/);
  }
});

test('Meals respect trainer priority, repeated-item stock, and the forced threshold before the last serving',()=>{
  const b={...bird,foods:[{id:4545,count:2,name:'Greens'},{id:2197,count:1,name:'Chocotonic'}],
    extras:[{key:'portion',a:4545,b:48,c:4},{key:'portion',a:2568,b:64,c:3},
      {key:'portion',a:2197,b:0,c:1},{key:'risk',a:2568,b:2,label:'Lethe'}]};
  assert.equal(desk.prepareMeal(b,[4545,2197]).valid,false);
  assert.equal(desk.prepareMeal(b,[4545,4545,4545]).valid,false);
  const meal=desk.prepareMeal(b,[4545,2568,4545,2568]);
  assert.equal(meal.valid,true);
  assert.equal(meal.arg,2568*65537);
  assert.equal(meal.slot,4545*65537);
  assert.equal(meal.force,true);
  assert.equal(desk.prepareMeal({...b,hunger:159},[4545,2568]).force,false);
  assert.equal(desk.prepareMeal({...b,hunger:160},[4545,2568]).force,true);
});

test('Trainer offers depend on real stage, story key items, fullness and inventory',()=>{
  const x=(key,a,b=0,c=0,label='')=>({key,a,b,c,label});
  const deskView=changes=>renderToStaticMarkup(h(desk.default,{bird:{...bird,
    extras:[x('guard',70),x('care',17,1,3),x('account',5000,9),x('egg',123,6,0,'Warm egg')],...changes},
    now:bird.at,busy:false,send:()=>{throw Error('unexpected send')}}));
  assert.match(deskView({stage:0,created:0}),/Warm egg/);
  assert.match(deskView({stage:2}),/Name your chocobo/);
  assert.doesNotMatch(deskView({stage:2}),/Compete|Chitchat/);
  const adult=deskView({stage:4});
  assert.match(adult,/Compete/);
  assert.match(adult,/Impatient/);
  assert.doesNotMatch(adult,/Curious/);
  assert.match(deskView({stage:2,hunger:230}),/Feed while full/);
  assert.match(deskView({stage:7}),/Review retirement/);
  assert.equal(desk.allowedName(541,521),false);
  assert.equal(desk.allowedName(521,447),false);
  assert.equal(desk.allowedName(-1,830),false);
  assert.equal(desk.allowedName(830,830),false);
  assert.equal(desk.allowedName(0,1),true);
});

test('Trainer confirmation pins inventory and permanent actions to the reviewed view',()=>{
  const x=(key,a,b=0,c=0,label='')=>({key,a,b,c,label});
  const b={...bird,stage:4,extras:[
    x('shop',4545,67,99,'Gysahl Greens'),x('auction',5608,3237,12,'Zegham Carrot'),
    x('auction',1,1,99,'Not food'),x('guard',27,0,1),x('account',25000,4),x('care',17,1),x('romance',3500,0,25000),
    x('ticket',1234567,1,3,'Gourmet'),x('sire',1234568,1,4,'AceAir'),x('dam',1234569,2,5,'Sky'),
    x('quest',4,0,8),x('whistle',32,23,1000),x('vcs',55,0,0,'Gold'),
  ]};
  let state=[],cursor=0, sent=[], nested=new Map();
  const react={...React,useState:initial=>{
    const i=cursor++, current=state;
    if(!(i in state))state[i]=initial;
    return [current[i],v=>current[i]=v];
  }};
  const module=source('stable/Trainer.tsx',{react,'../ui':ui,'./raising':r});
  function controls(bird=b,busy=false){
    const all=[]; cursor=0;
    function walk(tree){
      React.Children.forEach(tree,node=>{
        if(!React.isValidElement(node))return;
        if(node.type===ui.Btn || node.type===ui.Seg)all.push(node.props);
        else if(typeof node.type==='function' && ['Supplies','Breeding'].includes(node.type.name)){
          const parent=state;
          if(!nested.has(node.type))nested.set(node.type,[]);
          state=nested.get(node.type);
          walk(node.type(node.props));
          state=parent;
        }
        else walk(node.props.children);
      });
    }
    walk(module.default({bird,now:b.at,busy,send:order=>sent.push(order)}));
    return all;
  }
  const tab=id=>controls().find(x=>x.items).onChange(id);
  const button=(pattern,...args)=>{
    const found=controls(...args).find(x=>x.label && pattern.test(x.label));
    assert.ok(found,'missing control '+pattern);
    return found;
  };
  tab('breed');
  button(/Review honeymoon/).onPress();
  assert.equal(sent.length,0);
  assert.ok(button(/Confirm/,{...b,extras:[x('guard',28)]}).disabled);
  assert.ok(button(/Confirm/,b,true).disabled);
  button(/Confirm/).onPress();
  assert.deepEqual(sent.pop(),r.care('date',1234567,1234568,1234569));
  const stock=module.stockFor(b);
  assert.deepEqual(stock.map(x=>[x.a,x.b,x.max,x.held]),[[4545,67,99,1],[5608,3237,7,0]]);
  const account=(gil,room)=>({...b,extras:b.extras.map(x=>x.key==='account'?{...x,a:gil,b:room}:x)});
  assert.deepEqual(module.stockFor(account(25000,0)).map(x=>x.max),[0,0]);
  assert.deepEqual(module.stockFor(account(134,1)).map(x=>x.max),[2,0]);
  const store=controls().find(x=>x.items?.some(t=>t.id==='supply'));
  store.onChange('supply');
  button(/^67 gil$/).onPress();
  button(/^×3$/).onPress();
  button(/Review purchase/).onPress();
  assert.equal(sent.length,0);
  const revised={...b,extras:b.extras.map(x=>x.a===4545?{...x,b:70}:x)};
  assert.ok(button(/Confirm/,revised).disabled);
  assert.ok(button(/Confirm/,account(134,1)).disabled);
  assert.ok(button(/Confirm/,account(25000,0)).disabled);
  button(/Confirm/).onPress();
  assert.deepEqual(sent.pop(),r.care('buy',4545,6703,27));
  tab('whistle');
  button(/Use coupon/).onPress();
  button(/Confirm/).onPress();
  assert.deepEqual(sent.pop(),r.care('refill',32,1,27));
  tab('records');
  button(/Review retirement/).onPress();
  button(/Cancel/).onPress();
  assert.equal(sent.length,0);
  button(/Review retirement/).onPress();
  button(/End raising permanently/).onPress();
  assert.deepEqual(sent.pop(),r.care('retire',0,0,27));
  const full={...b,stage:7,extras:[x('guard',28,2),x('account',0,0)]};
  assert.ok(button(/Collect retirement items/,full).disabled);
  const delivered={...full,extras:[x('guard',29,4),x('account',0,0)]};
  const finish=button(/Finish retirement/,delivered);
  assert.ok(!finish.disabled);
  finish.onPress();
  button(/Confirm/,delivered).onPress();
  assert.deepEqual(sent.pop(),r.care('collect',0,0,29));
});

test('Adult markings follow the server mask in the portrait, at rest and on visits', () => {
  const {default: Scene, StagePortrait} = source('stable/Scene.tsx',{
    '../ventures/playback':{...playback,usePlayback:()=>({time:0,reduced:true,running:false})},
    'react-native':{...rn,Image:({source})=>h('img',{src:source.uri})}});
  const count=(Component,props)=> (renderToStaticMarkup(h(Component,props)).match(/<img[^>]+traits\.png/g)||[]).length;
  for(let mask=0;mask<8;mask++){
    const props={stage:'adult',color:4,appearance:mask};
    const n=[1,2,4].filter(flag=>flag & mask).length;
    assert.equal(count(StagePortrait,props),n);
    assert.equal(count(Scene,props),n);
    for(const action of ['feed','walk','compete','story','buy']){
      assert.equal(count(Scene,{...props,visit:{id:1,action,arg:4545}}),n,action);
    }
    for(const action of ['date','card']){
      assert.equal(count(Scene,{...props,visit:{id:1,action,arg:1,color:1,partner:2}}),0);
    }
    assert.equal(count(Scene,{stage:'empty',color:0,visit:{
      id:1,action:'retire',arg:0,priorStage:7,color:4,appearance:mask}}),n);
    for(const stage of ['egg','chick','adolescent']){
      assert.equal(count(Scene,{...props,stage}),0);
      assert.equal(count(StagePortrait,{...props,stage}),0);
    }
  }
  const motion=require('../src/stable/motion.json');
  const [,,cols,rows]=motion.sheets.traits;
  for(const key of ['adult','adult_bite','adult_step']){
    assert.equal(motion.traits[key].length,motion.sheets[key][2]);
    for(const pose of motion.traits[key]){
      assert.equal(pose.length,3);
      for(const [index,x,y,stride] of pose){
        assert.ok(index>=0 && index+4*stride<cols*rows && x>=0 && x<84 && y>=0 && y<102);
      }
    }
  }
});
