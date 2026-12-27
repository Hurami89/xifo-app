// Static rendering of actual React Native Web components. No browser, network or audio.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const React=require('react'), RN=require('react-native-web'), {renderToStaticMarkup:render}=require('react-dom/server');
const assert=require('node:assert/strict'), {test}=require('node:test');
const root=path.resolve(__dirname,'..'),cache=new Map();
let width=400,page='Radio',query='';
function source(p){
  const f= [p,p+'.web.tsx',p+'.tsx',p+'.ts'].find(x=>fs.existsSync(x) && fs.statSync(x).isFile());
  if(!f) throw Error(p);
  if(cache.has(f))return cache.get(f);
  if(f.endsWith('.json'))return JSON.parse(fs.readFileSync(f));
  if(f.endsWith('.mp3'))return f;
  if(/\.(jpg|png|webp)$/.test(f))return {uri:'data:image/'+(f.endsWith('.jpg')?'jpeg':path.extname(f).slice(1))+';base64,'+fs.readFileSync(f,'base64')};
  const resolve=id=>{
    if(id==='react-native')return {...RN,useWindowDimensions:()=>({width,height:900,fontScale:1,scale:1})};
    if(id==='expo-linear-gradient')return source(path.join(root,'node_modules/expo-linear-gradient/src/LinearGradient'));
    if(id==='react-native-safe-area-context')return {useSafeAreaInsets:()=>({left:0,right:0,top:0,bottom:0})};
    if(/\/(transport|sfx|store|MeScreen|armory)$/.test(id))return {LINKS:{website:''}};
    if(id.startsWith('.'))return source(path.resolve(path.dirname(f),id));
    return require(id);
  };
  let src=fs.readFileSync(f,'utf8');
  // Effects do not run during SSR. Inject only the starting view, fixture character and measured workshop width.
  if(f.endsWith('VanaSync.tsx'))src=src.replace("useState<Page>('Radio')","useState<Page>(getPage())").replace("const [query,search] = useState('');","const [query,search] = useState(getQuery());")+'\nexport {Dock};';
  if(f.endsWith('CraftScreen.tsx'))src=src.replace(/(const \[(who|loadedFor), .*?useState<string \| null>\()null/g,"$1'Testpilot'");
  if(f.endsWith('Scene.tsx'))src=src.replace('const [width, setWidth] = useState(0)','const [width, setWidth] = useState(360)');
  const js=ts.transpileModule(src,{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const e={};cache.set(f,e);new Function('require','exports','getPage','getQuery',js)(resolve,e,()=>page,()=>query);return e;
}
const load=n=>source(path.join(root,'src',n));
const {Dock}=load('vanasync/VanaSync'),{Session}=load('vanasync/session');
const {catalog,albums:records,episodes,songs}=load('vanasync/catalog');
const {default:PlayHub}=load('PlayHub'),{default:Craft}=load('CraftScreen');
const h=React.createElement;
let ev;
const s=new Session(catalog,events=>{ev=events; return {volume(){},load(){},stop(){}}},()=>{},()=>{});
s.restore(null);
const draw=(expanded,showBar=true)=>render(h(Dock,{s,expanded,showBar,onShowBar(){},open:()=>{}}));
const card={name:'Testpilot',race:1,face:1,nation:1,mlvl:10,mjob:1,crafts:{},jobs:{},squad:[],gil:1000,world:'Demo',craft:{tags:[],bags:[],keys:[],spec:0,rate:1,hq:1,ahRate:1,cap:110,modern:false,ah:false}};
const frame=(title,body)=>'<section><h2>'+title+'</h2><article inert>'+body+'</article></section>';
const active=()=>ev.status({position:63,duration:240,playing:true,loading:false});
test('Render the Play grid, crafting strip, full album, Radio, queue, podcast, error and narrow controls',()=>{
 const tile=render(h(PlayHub,{active:false,open:()=>{}}));
 assert.ok(tile.includes('Ventures. Send your squad out')&&tile.includes('Cards. Play Tetra Master'));
 assert.ok(!tile.includes('VanaSync'));
 assert.equal(render(h(Dock,{s,expanded:false,open(){}})),'');
 assert.equal(draw(false,false),'');
 const off=draw(true,false), on=draw(true,true);
 for(const [html,value] of [[off,'false'],[on,'true']]){
   const tag=html.match(/<[^>]+aria-label="Show mini-player"[^>]*>/)?.[0];
   assert.ok(tag?.includes('aria-checked="'+value+'"'),tag);
 }
 const idle=draw(false);
 assert.ok(idle.includes('Play VanaSync Radio')&&idle.includes('Open VanaSync'));
 let parts=frame('Play  /  Pixel cards',tile)+frame('VanaSync  /  Pinned controls',idle);
 s.start('Radio');active();
 const crafting=render(h(Craft,{cardsHint:[card],active:true,goMe:()=>{}}));
 assert.ok(crafting.includes('Pick a recipe')&&crafting.includes('Testpilot'));
 const before=s.current.id;
 assert.equal(draw(false,false),'');
 assert.equal(s.current.id,before);
 assert.ok(s.status.playing);
 const mini=draw(false);
 assert.ok(mini.includes('Pause')&&mini.includes(s.current.title.replaceAll('&','&amp;')));
 parts+=frame('Craftzilla  /  Radio playing',crafting+mini);
 const radio=draw(true);assert.ok(radio.includes('Station commercials'));
 page='Albums';s.start('Album',records[0].tracks.map(t=>t.id),9);active();
 const albums=draw(true);
 for (const row of records) assert.ok(albums.includes('Browse '+row.info.album.replaceAll('&','&amp;').replaceAll("'","&#x27;")),row.info.album);
 assert.ok(albums.includes('Divine Machinery')&&albums.includes('12 of 12 available')&&albums.includes('Seek in recording'));
 assert.ok(albums.includes('aria-label="Play The Last Wager"') && albums.includes('aria-label="Play Beyond the Gold"'));
 assert.ok(!albums.includes('aria-label="Play LINK//HEART"'));
 assert.ok(!albums.includes('Game Sync'));
 query='outta jeuno';
 const alias=draw(true);
 // (2026-12-26) the title is spelled with a plain apostrophe now, as J's approved list has it
 assert.ok(alias.includes('Play Straight Outta Vana&#x27;diel') && alias.includes('Play matches') && alias.includes('across all releases'));
 assert.ok(!alias.includes('aria-label="Play The Last Wager"'));
 query='no-such-track-9999';
 assert.ok(draw(true).includes('No tracks match this search.'));
 query='';
 assert.ok(draw(true).includes('12 of 12 available'));
 parts+=frame('Albums  /  Track 10',albums);
 page='Queue';const queue=draw(true);
 assert.ok(queue.includes('Divine Machinery')&&queue.includes('Beyond the Gold')&&!queue.includes('LINK//HEART'));
 page='Albums';width=320;s.start('Album',records[1].tracks.map(t=>t.id),1);active();
 const nox=draw(true);
 assert.ok(nox.includes('また、ヴァナ・ディールで。｜See You Again in Vana’diel') && nox.includes('NØX'));
 const count=records[1].tracks.length;
 assert.ok(nox.includes(count+' of '+count+' available') && !nox.includes('>ACT ') && !nox.includes('Divine Machinery'));
 for(const {title} of records[1].tracks)assert.ok(nox.includes('aria-label="Play '+title+'"'),title);
 assert.ok(radio.includes(songs.filter(t=>t.radio).length+' songs') && radio.includes('GILDED EMPIRE') && radio.includes('NØX'));
 assert.ok(radio.includes('The Dunes'));                                                    // (2026-12-26) the new album is offered to Radio
 assert.ok(!radio.includes('Battle Themes') && !radio.includes('Melodies of Forever'));      // (2026-12-23) game music is never offered to Radio
 parts+=frame('NØX  /  Track 02',nox);
 // (2026-12-26, J and NØX's handoffs of 25 and 26 Dec) The Battle Themes page: a heading per volume, Vol. VI before
 // Vol. XX, the bonus track with its badge, and the playing row's album is its volume. Gilded Empire keeps its acts.
 const battle=records.find(r=>r.info.albumId==='G001');
 s.start('Album',battle.tracks.map(t=>t.id),19);active();
 const themes=draw(true);
 const at=text=>{const i=themes.indexOf(text);assert.ok(i>=0,text);return i;};
 const order=['>Vol. I<','>Special Battle Theme<','>Vol. II<','>Vol. III<','>Vol. IV<','>Vol. V<','>Vol. VI — The Linkshell Calls<','>Vol. XX<'].map(at);
 assert.deepEqual(order,[...order].sort((a,b)=>a-b));
 assert.ok(at('aria-label="Play One Blade Out"')<at('>Vol. XX<') && at('>Vol. XX<')<at('aria-label="Play The First Experiment (Origin Story)"'));
 assert.ok(at('aria-label="Play The First Experiment (Origin Story)"')<at('aria-label="Play The Second Experiment (Solo Battle)"'));
 assert.equal(themes.split('>Bonus Track<').length-1,1);
 // the page numbers the rows of a collection listed by volume by their place: 01 to 23, whatever a song's own number
 const shown=[...themes.matchAll(/>(\d\d)(?:<!-- -->)? ·</g)].map(m=>+m[1]);
 assert.deepEqual(shown,Array.from({length:23},(_,i)=>i+1));
 assert.ok(themes.includes('23 of 23 available') && themes.includes('Melodies of Forever — Battle Themes'));
 assert.ok(themes.includes('Melodies of Forever: Battle Themes Vol. XX') && !themes.includes('>ACT '));
 parts+=frame('Battle Themes  /  Vol. XX bonus',themes);
 // an older title still finds its song, across all releases
 query='puppetmaster';
 const older=draw(true);
 assert.ok(older.includes('aria-label="Play Strings Attached"') && older.includes('1 match') && !older.includes('>Vol. I<'));
 query='';
 page='Albums';s.start('Album',records[0].tracks.map(t=>t.id),3);active();
 const acts=draw(true);
 assert.ok(['ACT I   /   The Promise','ACT II   /   The Fracture','ACT III   /   The Reckoning','ACT IV   /   The True Treasure'].every(h=>acts.includes('>'+h+'<')));
 assert.ok(acts.includes('aria-label="Play Strings Attached"') && !acts.includes('Puppetmaster') && !acts.includes('>Bonus Track<'));
 page='Albums';width=320;s.start('Album',records[1].tracks.map(t=>t.id),1);active();
 page='Podcasts';s.start('Podcasts',episodes.map(e=>e.id));active();width=320;
 const podcast=draw(true);
 assert.ok(podcast.includes('Between the Notes')&&podcast.includes('Forward 15s')&&!podcast.includes('Station commercials'));
 parts+=frame('Radio  /  Rotation',radio)+frame('Queue  /  Album order',queue)+frame('Podcasts  /  Episode 01',podcast);
 ev.error('Missing media');assert.ok(draw(false).includes('Retry'));
 if(!process.env.RENDER_TO)return;
 const fonts=[['Selawik','fonts/selawk.ttf'],['Selawik-Semibold','fonts/selawksb.ttf'],['Selawik-Bold','fonts/selawkb.ttf'],['Cinzel','tetra/Cinzel-Bold.ttf']].map(([face,file])=>'@font-face{font-family:'+face+';src:url(data:font/ttf;base64,'+fs.readFileSync(path.join(root,'assets',file),'base64')+')}').join('');
 const css=RN.StyleSheet.getSheet().textContent;assert.ok(css.length>500);
 fs.writeFileSync(process.env.RENDER_TO,'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>XI Forever Offline | Player views</title><style>'+fonts+css+
 'body{background:#070e23;color:#efeadf;max-width:1340px;margin:32px auto;font:16px Selawik;padding:0 20px}h1{font:28px Cinzel;color:#f4d794;margin:0}p{color:#bacbea;margin:8px 0 22px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:22px}h2{font:17px Selawik-Semibold;color:#f4d794}article{display:flex;flex-direction:column;background:#121f40;border:1px solid #4d658d;border-radius:8px;overflow:hidden}article>div{flex:auto!important}article div[role="button"]{cursor:default!important}article *{scrollbar-width:none}</style><h1>VanaSync</h1><p>Static component renders with a sample character and simulated playback. Open the Windows preview for interactive controls.</p><main>'+parts+'</main></html>');
});
