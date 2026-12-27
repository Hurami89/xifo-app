// The Weather page's maths (src/weather/engine.ts) against the server's: retail values from the server's own tests
// (src/test/tests/weather_container_tests.cpp) and, for every pool, the fingerprint scripts/make-weather-data.py wrote
// into data.ts from its own, separate working of the whole cycle.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),ts=require('typescript'),crypto=require('node:crypto');
function load(p,modules={}) {
  const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src',p),'utf8'),{fileName:p,compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  new Function('require','exports',js)(id=>modules[id]??require(id),exports);
  return exports;
}
const data=load('weather/data.ts');
const engine=load('weather/engine.ts',{'./data':data});
const CYCLE=2160*1440, EPOCH=1009810800*1000;
const zoneOf=name=>{const i=data.POOLS.findIndex(p=>p.name===name);return data.ZONES.find(z=>z.pool===i);};

test('the weather clock counts 2.4f seconds a minute',()=>{
  assert.equal(engine.weatherMinute(EPOCH),0);
  assert.equal(engine.weatherMinute(EPOCH+2400),0);
  assert.equal(engine.weatherMinute(EPOCH+2401),1);
  assert.equal(engine.weatherMinute(EPOCH-1),0);
  // exact against whole-number arithmetic, far past where plain doubles would slip
  for(const ms of [1790454431188,1797629367035,1793631517141,1793631682595,4102444800000,EPOCH+5033165,EPOCH+5033164]){
    const want=Number(BigInt(ms-EPOCH)*2097152n/5033165000n);
    assert.equal(engine.weatherMinute(ms),want);
    const first=engine.weatherMinuteMs(want);
    assert.equal(engine.weatherMinute(first),want);
    assert.equal(engine.weatherMinute(first-1),want-1);
  }
});

test('every pool: the whole cycle is the one the data script worked out',()=>{
  assert.ok(data.POOLS.length>=25);
  data.POOLS.forEach((pool,i)=>{
    const zone=data.ZONES.find(z=>z.pool===i);
    assert.ok(zone,pool.name+' is used by a zone');
    const {start,wx}=engine.changesOf(zone);
    assert.equal(start.length,wx.length);
    assert.equal(start[0],0);
    const bytes=Buffer.alloc(start.length*4);
    start.forEach((m,k)=>bytes.writeUInt32LE(m,k*4));
    const sum=crypto.createHash('sha256').update(bytes).update(Buffer.from(wx)).digest('hex').slice(0,16);
    assert.equal(sum,pool.sum,pool.name);
  });
});

test('retail zone-ins: the weather then, the one before it, and when it began',()=>{
  // pool, Earth time (ms), [start minute, weather] of the weather then, and of the one before it
  const zoneIns=[
    ['base_01',1790454431188,[1786460,1],[1786207,0]],
    ['base_07',1797629367035,[1665684,6],[1665592,14]],
    ['base_18',1778637986385,[0,1],[0,1]],
    ['cop_05',1796780656579,[1312016,2],[1311855,1]],
    ['cop_03',1793631517141,[3109124,14],[3109038,10]],   // just before a new cycle
    ['cop_03',1793631682595,[0,18],[3109124,14]],         // just after
    ['toau_06',1792552492247,[2658930,6],[2658723,18]],
  ];
  let checked=0;
  for(const [name,ms,latest,previous] of zoneIns){
    const zone=zoneOf(name);
    if(!zone)continue;                                    // a pool none of the app's places uses
    checked++;
    assert.equal(engine.weatherAt(zone,ms),latest[1],name);
    if(latest[0]===previous[0])continue;                  // a pool with one weather
    const abs=engine.weatherMinute(ms),began=engine.weatherMinuteMs(abs-abs%CYCLE+latest[0]);
    assert.equal(engine.weatherAt(zone,began),latest[1],name+' at its first millisecond');
    assert.equal(engine.weatherAt(zone,began-1),previous[1],name+' a millisecond before');
    // and nextChange, asked a moment before, names that change and that millisecond
    assert.deepEqual(engine.nextChange(zone,began-1),{wx:latest[1],ms:began},name);
  }
  assert.ok(checked>=4,'pools the app uses were checked: '+checked);
});

test('a day adds up to 100 percent and agrees with the weather at each moment',()=>{
  const day=engine.vanaClock(1790454431188).dayNo;
  for(const zone of data.ZONES){
    for(const d of [day,day+1,day+300]){
      const odds=engine.oddsFor(zone,d);
      assert.equal(odds.reduce((s,c)=>s+c.pct,0),100,zone.name);
      for(let i=1;i<odds.length;i++)assert.ok(odds[i-1].pct>=odds[i].pct);
      // the weather at noon is one of the day's weathers unless it is too short to list
      const noon=engine.weatherAt(zone,engine.dayStartMs(d)+engine.DAY_MS/2);
      const hour=engine.oddsAt(zone,d,12);
      assert.equal(hour.reduce((s,c)=>s+c.pct,0),100);
      assert.ok(hour.some(c=>c.wx===noon)||hour[0].pct>=99,zone.name);
      for(const el of [0,1,2,3,4,5,6,7])
        assert.equal(engine.elementChance(zone,d,el),odds.reduce((s,c)=>s+(engine.elementOf(c.wx)===el?c.pct:0),0));
    }
  }
  const found=engine.hunt(5,day,3);
  assert.ok(found.every(h=>engine.elementOf(h.wx)===5&&h.pct>0));
});

test('a pool that never changes',()=>{
  const still=data.ZONES.find(z=>engine.changesOf(z).start.length===1);
  if(!still)return;
  const now=1790454431188;
  assert.deepEqual(engine.oddsFor(still,engine.vanaClock(now).dayNo),[{wx:engine.weatherAt(still,now),pct:100}]);
  assert.equal(engine.nextChange(still,now).wx,engine.weatherAt(still,now));
});
