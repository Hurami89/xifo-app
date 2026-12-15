/**
 * Original forecast atlas. Run node art/draw_weather_atlas.cjs after make_pixel_weather.py.
 * Authoring dependency: sharp. Station centres live in src/weather/art.ts. From the
 * kit, rebuild the second client with dev/weather/build_weather_addon.py --app ...
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const W=288,H=162, N=W*H, region=new Uint8Array(N), pixels=Buffer.alloc(N*3);
const app=path.resolve(__dirname,'..');
const ink='513832',dark='343038',ochre='a66837',beige='e4b970',paper='ffedb4';
const rand=(x,y,s=7)=>{let i=Math.imul(x,13173)+Math.imul(y,75397)+s*219467;i=Math.imul(i^(i>>>15),2246822519);return ((i^(i>>>13))>>>0)/4294967296};
function put(x,y,hex){
  if(x>=0&&x<W&&y>=0&&y<H) pixels.writeUIntBE(parseInt(hex,16),(y*W+x)*3,3);
}
function line(c,...points){
  for(let j=2;j<points.length;j+=2){
    const x=points[j-2],y=points[j-1],a=points[j]-x,b=points[j+1]-y,n=Math.max(Math.abs(a),Math.abs(b),1);
    for(let i=0;i<=n;i++)put(x+Math.round(a*i/n),y+Math.round(b*i/n),c);
  }
}
function island(id,points){
  // Offset small bays between the headlands. Keep the shape independent of the textures.
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x+.75*Math.sin(y*.7+x*.3)+.55*Math.sin(x*.48-y*1.1)+.7*(rand(x,y,2)-.5);
    const v=y+.7*Math.cos(x*.57)+.6*Math.cos(x*1.7+y*.4)+.8*(rand(x,y,8)-.5);
    let hit=false;
    for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
      let a=points[i+1],b=points[j+1];
      if((a>v)!==(b>v) && u<points[i]+(v-a)*(points[j]-points[i])/(b-a))hit=!hit;
    }
    if(hit)region[y*W+x]=id;
  }
}
// Quon, from the ice shelf around the western peninsula to the pair of southern capes.
island(1,[42,23,53,17,55,9,66,6,77,9,85,5,95,7,100,12,106,9,115,9,127,16,115,18,110,24,105,31,111,38,121,38,120,44,129,46,125,54,134,57,128,63,132,69,127,79,120,81,113,88,113,93,126,93,128,97,120,100,116,109,109,111,105,119,95,117,84,113,80,107,70,106,73,99,85,98,83,92,75,89,67,93,59,92,53,104,47,108,45,98,50,91,48,84,56,77,60,75,57,69,46,66,41,57,52,58,58,54,52,46,54,39,48,37,54,32,48,29]);
// Mindartia. A long curling eastern reach, high north ridge, and sheltered southern coast.
island(2,[153,64,161,54,175,53,178,45,184,39,180,31,183,23,189,29,190,37,198,43,199,50,207,49,211,41,209,33,215,40,218,48,227,50,230,45,233,56,229,61,235,68,232,76,225,66,220,66,213,72,199,70,195,75,204,81,214,83,219,92,227,97,220,104,215,98,208,101,196,101,190,108,191,116,186,120,190,127,178,124,170,130,166,124,158,126,160,118,153,114,160,108,164,101,172,100,170,92,175,87,166,83,163,75,157,73]);
// Kuzotz, Elshimo, Tavnazia and the cold-water islands.
island(3,[19,119,29,122,41,117,57,123,58,130,68,136,68,144,77,153,62,149,55,144,50,147,38,142,35,135,27,134]);
island(4,[192,135,201,131,211,132,219,127,224,115,228,121,227,128,235,135,232,142,223,144,221,152,212,155,202,151,203,144,196,143]);
island(5,[19,86,29,88,30,94,39,96,36,107,33,111,29,106,27,99,22,95]);
island(6,[134,31,138,23,145,21,156,27,154,34,149,37,145,45,138,44,141,37]);
island(7,[135,64,139,57,146,56,151,61,149,70,143,74,136,71]);
island(8,[251,14,258,12,263,7,273,8,281,13,276,18,279,24,276,28,270,24,264,31,258,29,260,20,253,21]);
for(const [x,y,w,h] of [[34,26,4,2],[40,29,2,2],[41,84,4,2],[24,105,3,4],[14,92,3,2],[61,154,4,2],[82,155,5,2],[130,145,4,6],[134,139,2,3],[139,133,2,2],[156,16,5,2],[164,20,3,3],[171,22,2,2],[241,78,2,3],[229,108,3,2],[237,88,2,1],[196,145,2,2],[254,27,2,2],[263,34,2,1],[281,33,2,3],[149,80,2,2],[35,113,3,1],[211,28,2,3]]){
  island(9,[x-w,y-h,x+w,y-1,x+w-1,y+h,x-w+1,y+1]);
}
const near=(x,y)=>x>=0&&x<W&&y>=0&&y<H?region[y*W+x]:0;
const desert=['b47643','ce954e','dfac5c','ecbe72','f0ce8e'];
const land=['ad774a','c9975d','dfb36c','ebc987','f2d799'];
const green=['777844','929057','b6aa64','ccbc7e','e3ce8f'];
const ice=['8e8980','aca58b','d1c4a1','ebdbad','fff0c7'];
const sea=['404e54','455b5e','496267','506b6b','577171','65827c'];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const id=near(x,y),u=rand(x,y),edge=Math.min(x,y,W-x-1,H-y-1);
  let dist=6;
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++)if(!!near(x+dx,y+dy)!==!!id)dist=Math.min(dist,Math.hypot(dx,dy));
  const patch=Math.cos(.14*x+.1*y)+Math.sin(.37*y-.065*x)+.7*Math.cos(.9*y-.21*x);
  if(id){
    let ramp=id===3||id===1&&y>97?desert:id===6||id===1&&y<28+Math.cos(x/8)*4?ice:id===4||id===8||id===1&&y<67||id===2&&(y<74||y>99)?green:land;
    const k=Math.max(0,Math.min(4,Math.floor(2.93+.42*patch+1.35*(u-.5)-.3*Math.max(0,4-dist))));
    let col=ramp[k];
    if(dist<=1)col=ink;
    else if(dist<1.9)col=near(x,y-2)?ochre:paper;
    else if(dist<2.25)col=beige;
    put(x,y,col);
  }else{
    let i=Math.floor(2.85+.47*patch+1.1*(u-.5)-Math.max(0,10-edge)/4);
    let col=sea[Math.min(5,Math.max(0,i))];
    if((x===144||x%36===0||y%27===0)&&u>.2)col='708579';
    if(dist===1)col='e9c881';
    else if(dist<2.4)col='8e9b82';
    else if(dist<3.25)col='708e82';
    else if(dist<4.1&&u>.34)col='91a285';
    put(x,y,col);
  }
}
function glyph(x,y,rows,pal){
  rows.forEach((row,j)=>[...row].forEach((k,i)=>{if(pal[k])put(x+i,y+j,pal[k])}));
}
for(let y=7;y<157;y+=3)for(let x=6;x<281;x++){
  if(rand(x,y,82)>.989&&![0,1,2,3,4,5].some(k=>near(x+k,y)))glyph(x,y,['.a..a.','b.bb.b'],{a:'809589',b:'788c7f'});
}
// Ink rivers, bridges and post roads behind the weather overlay.
for(const points of [[97,29,92,38,97,45,93,54,101,60,103,68,110,75,112,83,110,89,116,94],[94,54,86,56,79,61,68,60,58,65],[187,40,184,49,189,57,183,68,194,75],[180,90,184,98,176,107,171,115,166,119]]){
  line('8c7457',...points.map((n,i)=>i%2?n+1:n));line('536e6b',...points);
}
line(ink,128,62,143,65,158,62);line(paper,128,61,143,64,158,61);
for(const [sx,sy,ex,ey] of [[69,51,83,70],[83,70,65,88],[83,70,99,87],[99,87,105,108],[99,87,118,72],[118,72,127,62],[91,44,118,48],[119,49,127,61],[165,62,175,82],[175,82,190,99],[190,99,173,119],[190,99,213,93]]){
  for(let q=0;q<1;q+=.12)put(Math.round(sx+(ex-sx)*q),Math.round(sy+(ey-sy)*q),'905e3a');
}
function mountain(x,y){
  glyph(x-4,y-5,['....i....','...iwi...','...wibi..','..iwibi..','.iwababi.','ia.a.ib.i'],{i:'66432c',b:'9d6138',w:paper,a:'c18842'});
}
for(const [x,y] of [[58,25],[64,23],[71,28],[77,25],[82,29],[87,31],[93,31],[101,32],[108,40],[58,47],[62,50],[78,80],[86,83],[89,91],[96,97],[103,97],[108,100],[117,100],[185,47],[191,51],[198,63],[203,67],[211,68],[220,61],[182,90],[187,88],[193,90],[200,94],[181,112],[187,113],[213,141],[219,138],[42,130],[49,134]]){
  if(near(x,y))mountain(x,y);
}
for(const [x,y] of [[62,39],[80,46],[89,50],[86,58],[78,67],[100,69],[105,78],[116,58],[167,65],[176,60],[190,62],[207,55],[218,59],[185,104],[172,116],[205,141],[215,146],[263,16]]){
  for(let k=0;k<11;k++){
    const a=x+Math.floor(14*rand(x,k,1))-7,b=y+Math.floor(10*rand(y,k,9))-5;
    if(near(a,b)&&near(a,b+2)&&near(a-2,b))glyph(a,b,['.o.','oco','gcg','.b.'],{o:'78643e',g:'586046',c:'7a804a',b:'735232'});
  }
}
for(const [x,y] of [[32,127],[41,138],[49,130],[55,137],[63,142],[87,103],[109,108]])glyph(x,y,['..aaaa...','aa....bb.','....bb...'],{a:'a36838',b:'f5dc91'});
function towers(x,y,roof){
  glyph(x-5,y-6,['.....i.....','....iri....','.i..iri..i.','iri.iti.iri','iti.iti.iti','ititttttiti','ibtiiiitbii','iiiaaiiaiii'],{i:ink,r:roof,t:paper,b:'c4965f',a:'804425'});
}
for(const args of [[69,53,'b34737'],[105,110,'42578a'],[143,68,'672d5b'],[174,119,'52704d'],[266,19,'8f5542']])towers(...args);
// Compass and gilded ruled margins.
const cx=16,cy=142;
for(let y=-14;y<=14;y++)for(let x=-14;x<=14;x++){
  const r=Math.hypot(x,y),a=Math.abs(x),b=Math.abs(y);
  if(r>9.45&&r<10.65)put(cx+x,cy+y,'bd975c');
  if(Math.abs(a-b)<=1&&a<8)put(cx+x,cy+y,'c59350');
  if(4*Math.min(a,b)+Math.max(a,b)<14)put(cx+x,cy+y,(x*y>=0)!==(a>b)?'f7d18a':'653f31');
  if(r<2.1)put(cx+x,cy+y,ink);
}
glyph(13,121,['a...a','aa..a','a.a.a','a..aa','a...a'],{a:paper});
function rule(x,y,r,b,c){line(c,x,y,r,y,r,b,x,b,x,y)}
rule(0,0,W-1,H-1,ink);rule(1,1,W-2,H-2,'c29b5e');rule(2,2,W-3,H-3,'78513a');
rule(245,1,287,41,ink);rule(246,2,286,40,'e8bb72');rule(247,3,285,39,'865334');
for(const [x,y] of [[4,4],[4,157],[241,4],[283,157]])glyph(x-2,y-2,['..b..','.bwb.','bwawb','.bwb.','..b..'],{w:paper,b:ochre,a:ink});
// Restore locations if make_pixel_weather.py just emitted the older coordinates.
// Preserve IDs, ordering and the app's other generated metadata.
const locations={
  sandoria:[70,52],valkurm:[65,88],jugner:[92,44],beaucedine:[98,21],xarcabard:[69,17],
  batallia:[118,48],lattheine:[84,70],bastok:[105,108],pashhow:[100,87],rolanberry:[119,72],
  altepa:[48,132],jeuno:[143,65],qufim:[145,31],windurst:[173,119],tahrongi:[190,99],
  meriphataud:[175,82],sauromugue:[165,62],zitah:[203,57],buburimu:[213,93],
  yuhtunga:[212,139],tavnazia:[32,99],ahturhgan:[266,18]
};
const source=path.join(app,'src/weather/art.ts'),src=fs.readFileSync(source,'utf8'),found=new Set();
const updated=src.replace(/(key: '([a-z]+)', zone: \d+, )x: \d+, y: \d+/g,(_,prefix,key)=>{
  if(!locations[key]||!near(...locations[key]))throw Error('Review station '+key);
  found.add(key);
  return prefix+'x: '+locations[key][0]+', y: '+locations[key][1];
});
if(found.size!==Object.keys(locations).length)throw Error('Check station count');
if(updated!==src)fs.writeFileSync(source,updated);
sharp(pixels,{raw:{width:W,height:H,channels:3}}).resize(W*4,H*4,{kernel:'nearest'}).png().toFile(path.join(app,'assets/weather/map.png')).catch(e=>{console.error(e);process.exitCode=1});

