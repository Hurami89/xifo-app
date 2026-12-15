/**
 * Pixel finishing pass for the twelve-pose sheets from gen_mates.py. Node 22.15+.
 * node art/finish_mates.cjs /path/to/original/gm /path/to/finished/gm
 *
 * Work on a fresh export, not on a previously finished sheet. The palette is
 * hand-authored. A crest's stitches are anchored to the material in each pose,
 * so the hat can turn or a shield can move without changing the animation rig.
 * The transparent mask and the 3x nearest-neighbour pixel grid are immutable.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { inflateSync, deflateSync, crc32 } = require('node:zlib');
const assert = require('node:assert/strict');
const W = 144, H = 100, COLS = 6, ROWS = 2, Z = 3;
const jobs = 'WAR MNK WHM BLM RDM THF PLD DRK BST BRD RNG SAM NIN DRG SMN BLU COR PUP'.split(' ');
const series = s => s.split(' ').map(x => parseInt(x, 16));

// A small number of steps for each material. For the same metal, reserve the
// last shade for a cut edge or a glint. Shadows share a blue-black key line.
const INK = 0x100e1c;
const materials = {
  ink: '100e1c',
  leather: '281c28 49303a 724132 a66740 ca8a49 f6c275',
  chestnut: '2c1b27 502934 79402f a95a33 db883b ffc76a',
  auburn: '39162b 692530 a13622 d95724 f58437 ffc35d',
  flax: '4b2533 8c462c d57f2d f7b73c ffdf73 fff5b0',
  silver: '271e39 4c425a 746d8c 9a9fb9 cfd9eb fcf8f4',
  peach: '652f37 98433a ce7651 f39d68 ffc997 ffe4c0 fff6dd',
  umber: '50253c 793637 ab5637 db7748 f7a667 ffce92 ffebb2',
  pearl: '583349 8d4c4b bd6951 ea966d ffbe8e ffe0b6 fffae5',
  linen: '442635 744139 99613f c39563 e5bb82 f8dfb0 fff3d7',
  gold: '4a2935 945023 ce8123 f5b438 ffde6d fff7bc',
  steel: '272335 474358 747082 9c9bb0 d0cfe0 fffbf7',
  frost: '211e39 3e3b63 636b94 99aaca d4e4fa ffffff',
  slate: '211828 403248 5f5168 8c879f c8c5d3 fffafd',
  crimson: '3d1127 78132a ae1232 de222b fa4835 ff9368',
  ruby: '47142c 7f102b b61b38 d9223c fc4247 ff946e',
  lacquer: '411120 771825 ac1c23 da3725 f75628 ffb74f',
  blue: '191537 2b2766 304499 456de2 77aeff b9edff',
  storm: '1a1634 312864 464093 6665da 7fb5ff cbf4ff',
  violet: '1a1233 3a2059 5b328d 9a4bdd d693ff fff1ff',
  forest: '102333 144339 12634b 31935c 76c972 d7eb77',
  olive: '1a2527 273e2d 395c2e 5a963c 9dc456 e4f589',
  moss: '1d2c2e 265042 367752 50a471 8fcc7e e6f0aa',
  sea: '112638 174655 136a78 1b9caa 65d8d2 b7fce4',
  ice: '18233a 144474 086bac 199fde 74eaff e2ffff',
  velvet: '19132d 2a2246 483768 66549a 9384d8 d5d7ff',
  onyx: '201934 382f4d 564867 77658a ad98bb e1ddff',
  navy: '151329 272448 3b4270 5b6192 919cc4 e2f1ff',
  soot: '20162a 352638 50384b 846379 bf9fa9 eed7cc',
  copper: '40212b 7d3020 b94e1d e97924 ffb84b ffe197',
  shade: '182139 2e3854 4d617d 7c94ab b4cad8 f2ede2',
};
for (const key of Object.keys(materials)) materials[key] = series(materials[key]);
// Overlapping dye families get their own swatches on the jobs that wear them.
const dye = {
  WAR: { red:'crimson', steel:'slate', shade:'slate' },
  MNK: { red:'lacquer', gold:'copper', steel:'frost', blue:'violet' },
  WHM: { red:'ruby', steel:'frost' },
  BLM: { steel:'velvet', shade:'velvet', blue:'velvet' },
  RDM: { red:'crimson', steel:'frost' },
  THF: { green:'forest', steel:'frost' },
  PLD: { blue:'blue', steel:'frost' },
  DRK: { red:'ruby', shade:'onyx', steel:'onyx', blue:'violet' },
  BST: { gold:'copper', steel:'steel', blue:'blue' },
  BRD: { green:'moss' },
  RNG: { green:'olive' },
  SAM: { red:'lacquer', steel:'slate', shade:'soot' },
  NIN: { blue:'navy', steel:'navy', shade:'navy' },
  DRG: { blue:'storm', steel:'storm', shade:'storm' },
  SMN: { green:'olive', steel:'frost' },
  BLU: { blue:'blue', steel:'frost' },
  COR: { red:'lacquer', steel:'soot', shade:'soot' },
  PUP: { red:'lacquer', sea:'sea', steel:'steel' }
};
const hair = ['','chestnut','chestnut','silver','silver','flax','flax','auburn','shade'];
const skin = ['','peach','peach','pearl','pearl','peach','peach','umber','shade'];
const cuts = {
  cloth:[41,68,106,151,207], metal:[47,86,125,174,222],
  dye:[51,92,130,172,215], gold:[92,144,183,217,242], red:[60,104,150,191,223],
  brown:[53,85,112,146,188], peach:[82,122,152,174,204,230],
};
function rank(v, steps) { let n=0; while (n<steps.length && v>=steps[n]) n++; return n; }
function swatch(rgb,job,race,part){
  const [r,g,b]=rgb, hi=Math.max(r,g,b), lo=Math.min(r,g,b), diff=hi-lo;
  const val=(r*3+g*5+b*2)/10;
  const hue=diff===0 ? 0 : hi===r ? ((g-b)*60/diff+360)%360 : hi===g ? 120+(b-r)*60/diff : 240+(r-g)*60/diff;
  const sat=diff/Math.max(hi,1);
  let key, shade;
  const isHead=part===1;
  const isMetal=sat < .15 || (sat < .31 && val<128 && (hue<22||hue>315));
  const darkCloth=['NIN','BLM','DRK','DRG','COR'].includes(job);
  if(hi<=27 || val<20 || hi<=34 && val<26) {
    key='ink'; shade=0;
  } else if(isMetal || (hue>192 && hue<324 && sat<.31)){
    key = isHead && (job==='MNK'||job==='NIN') && hi>181 ? 'frost' :
          isHead && [3,4].includes(race) && hi>110 ? 'silver' :
          race===8 && (isHead || hi>99) ? 'shade' :
          isHead && job==='NIN' && hi>100 ? 'frost' : (dye[job].steel || 'steel');
    shade=rank(val,darkCloth && key!=='silver' && key!=='shade' && key!=='frost'?cuts.cloth:cuts.metal);
  } else if((hue>=324||hue<11) && sat<.43 && val<152){
    key=dye[job].shade||'slate'; shade=rank(val,cuts.cloth);
  } else if(hue>=324 || hue<11 || (hue<16 && sat>.64 && (job==='SAM'||job==='WAR'||job==='COR'||job==='RDM'||job==='PUP'))) {
    key=dye[job].red||'crimson'; shade=rank(hi,cuts.red);
  } else if (hue<58) {
    if(race===7 && isHead && sat>.66 && hue<38){
      key='auburn';shade=rank(hi,[53,96,155,203,240]);
    } else if(hi>157 && sat<.62 && hue<43 && isHead && race!==8) {
      key=skin[race]; shade=rank(val,cuts.peach);
    } else if(hi>128 && hue>22 && sat<.56 && (job==='BST'||job==='PUP'||job==='THF'||job==='BRD'||job==='RNG'||job==='SMN')){
      key='linen'; shade=rank(val,[90,110,140,165,200,226]);
    } else if ((hue>34 || (hue>29 && sat>.7 && hi>149)) && (r>90 || g>77)) {
      key=(isHead && (race===5||race===6) && hue<44 && hi>160) ? 'flax' : dye[job].gold||'gold';
      shade=rank((hi+g)/2,cuts.gold);
    } else if (hi>159 && sat<.64 && (isHead || hue<=31 || sat<.33)) {
      key=skin[race]==='shade' ? 'peach' : skin[race]; shade=rank(val,cuts.peach);
    } else {
      key=isHead && race!==8 && race!==3 && race!==4 ? hair[race] : 'leather';
      shade=rank(hi,cuts.brown);
    }
  } else if (hue<146) {
    key=dye[job].green||'olive'; shade=rank(hi,cuts.dye);
  } else if(hue<188){
    key='sea'; shade=rank(hi,cuts.dye);
  } else if(hue<216 && sat>.33){
    key='ice'; shade=rank(hi,cuts.dye);
  } else if(hue<262 || (hue<286 && job==='DRG')){
    key=dye[job].blue||'blue';
    shade=rank(hi, darkCloth?cuts.cloth:cuts.dye);
  } else {
    key='violet'; shade=rank(hi,cuts.dye);
  }
  return {key,shade,col:materials[key][shade],hue,sat,hi,val};
}

// A tiny piece of hand-set pixel jewellery for each job. Patterns are native
// pixels. Their dark undersides stay distinct against silver and ivory cloth.
// D=ink, b=burnished edge, g=gold, y=lit edge, w=white, c/a=dye and highlight.
const pins = {
  WAR: [49,56,'red','ff5939','ffcb50',['.yyg..','ygbbg.','gbcwyb','.gacb.','..bd..']],
  MNK: [51,42,'bright','b51b2b','ff4d32',['..c..','.cac.','cawac','.cac.','..c..']],
  WHM: [47,40,'red','c41a38','ff3552',['.ca.','cwwa','.cw.','.cc.']],
  BLM: [51,30,'gold','2068c4','66fff3',['..y..','.ywg.','gwacb','.gcb.','..b..']],
  RDM: [50,34,'red','1b476d','76e2f8',['..y..','ygyg.','.gacb','..gb.']],
  THF: [50,42,'green','126758','a5f663',['...y.','..ygb','.gacb','gcb..','.b...']],
  PLD: [71,66,'blue','1f3b99','45afff',['..w..','.ywy.','ygwgy','.ygy.','..g..','..b..']],
  DRK: [52,37,'dark','ac1432','ff4459',['c...c','.cac.','.dwd.','..a..','..c..']],
  BST: [47,56,'fur','7a3d23','ffe1a0',['.ygy.','yacag','.ycy.','..g..']],
  BRD: [51,32,'green','8e2638','fa6c44',['..yy.','.ygg.','ywagb','.gcb.','..b..']],
  RNG: [51,37,'green','206448','d3f07b',['...y.','..yg.','.yab.','ygb..','bb...']],
  SAM: [47,37,'red','ad1726','ed3f26',['.gyg.','ybcby','gbwbg','.gbg.','..b..']],
  NIN: [56,42,'cool','202141','4b58a5',['wwwwy','ycacy','yaccy','ccccc']],
  DRG: [53,40,'violet','1969c8','77f5ff',['a...y','.awy.','..ac.','..c..']],
  SMN: [54,61,'green','178a66','87ffe0',['..y..','.yag.','gwacb','.gcb.','..b..']],
  BLU: [61,33,'royal','0b698c','74ffff',['..y..','.gwg.','gwacg','.gcb.','..b..']],
  COR: [52,32,'hat','b02932','ff7347',['.y.y.','ygygb','.yacg','.gbb.']],
  PUP: [54,34,'teal','bd4f19','ff9955',['.y.y.','ygwgy','.gac.','..b..']]
};
function accepts(m,tag) {
  if(!m||m.key==='ink')return false;
  const {hue:h,sat:s,hi:v,val:l}=m;
  switch(tag){
    case 'red': return (h<14 || h>335) && s>.42 && v>73;
    case 'cool': return (h>=194 && h<295 || s<.18) && l>73;
    case 'bright': return s<.23 && l>145;
    case 'gold': return h>25 && h<56 && s>.61 && v>180;
    case 'green': return h>=63 && h<152 && s>.18 && v>51;
    case 'blue': return h>201 && h<260 && s>.20 && v>89;
    case 'violet': return h>200 && h<299 && s>.22 && v>80;
    case 'dark': return (s<.29 && v>49 && v<137) || ((h<9 || h>320) && v>96 && s>.47);
    case 'fur': return h>25 && h<54 && v>177 && s<.55;
    case 'royal': return h>212 && h<254 && s>.4 && v>106;
    case 'hat': return v>33 && v<110 && s<.33;
    case 'teal': return h>154 && h<209 && v>59 && s>.23;
  }
  return false;
}
function stitch(job,race,f,m,pixels) {
  const [cx,cy,target,c,a,pattern]=pins[job];
  const galkaBand=race===8 && (job==='MNK'||job==='NIN');
  const x0=cx+(f===11?-4:0), y0=cy+((f>5&&f<11)?3:0)-(galkaBand?7:0);
  const gold={b:0x713427,g:0xe18c21,y:0xffde71,w:0xfffbe5,d:INK,c:parseInt(c,16),a:parseInt(a,16)};
  const dx=Math.floor(pattern[0].length/2), dy=Math.floor(pattern.length/2);
  let at=-1, best=-Infinity;
  const crest=cy<50;
  for(let y=Math.max(20,y0-10);y<=Math.min(crest?51:76,y0+12);y++){
    for(let x=x0-15;x<=x0+13;x++){
      const p=x+y*W;
      if(!accepts(m[p],target))continue;
      // Galka skin can sit very close to the cool silver of a headband.
      // Prefer the raised seam and skip the embellishment if it is occluded.
      if(galkaBand && (m[p].val<187 || y>y0+4))continue;
      let same=0, fill=0, warmth=0;
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const t=m[p+j*W+i];
        if (!t || t.key==='ink')continue;
        fill++;
        if(accepts(t,target))same++;
        if(t.key==='peach'||t.key==='pearl'||t.key==='umber') warmth++;
      }
      if(same<6 || fill<18 || (warmth>=6 && target!=='fur'))continue;
      const d=Math.abs(x-x0)+Math.abs(y-y0);
      const score=Math.min(same,16)+fill*.28-d*.59-warmth*.5;
      if(score>best){at=p;best=score}
    }
  }
  if(at<0)return false;
  for(let y=0;y<pattern.length;y++)for(let x=0;x<pattern[y].length;x++){
    const key=pattern[y][x], p=at+(y-dy)*W+(x-dx);
    if(key!=='.'&&m[p]&&m[p].key!=='ink') pixels[p]=gold[key];
  }
  return true;
}

// Direct the short, stepped highlight into an existing lock of hair. Dye the
// lower lip of the lock with the ambient shadow rather than adding a contour.
function lockLight(job,race,m,pixels){
  if(!['WAR','PLD','NIN','THF','MNK','SMN'].includes(job)||race===8)return;
  const key=hair[race], ramp=materials[key];
  const strokes=[[0,0],[1,0],[2,0],[2,-1],[3,-1],[5,-1]];
  let best=-Infinity, at=-1;
  for(let y=26;y<41;y++)for(let x=39;x<61;x++){
    const p=y*W+x;
    if(!m[p]||m[p].key!==key)continue;
    let cnt=0,sum=0;
    for(const [i,j] of strokes){
      const t=m[p+j*W+i];
      if(t&&t.key===key&&t.shade>0){cnt++;sum+=t.shade}
    }
    if(cnt<5)continue;
    const score=cnt*3+sum*.45-Math.abs(y-34)*.75-Math.abs(x-49)*.4;
    if(score>best){at=p;best=score}
  }
  if(at<0)return;
  for(const [i,j] of strokes){
    const p=at+j*W+i;
    if(m[p]&&m[p].key===key&&m[p].shade>0)pixels[p]=ramp[Math.min(5,m[p].shade+1)];
  }
}

// Distil low-contrast singletons into clusters. Never eat a one-pixel contour,
// eye, or glint. Pick the light-facing stair of a material for its bright edge.
function finish(job,race,f,m){
  const result = new Int32Array(W*H).fill(-1);
  for(let p=0;p<m.length;p++){
    const base=m[p]; if(!base)continue;
    if(base.key==='ink'){result[p]=INK;continue}
    const x=p%W;
    const adjacent=[m[p-W],x>0?m[p-1]:null,x<W-1?m[p+1]:null,m[p+W]];
    let paint=base;
    for(const t of adjacent){
      if(!t||t.key==='ink'||Math.abs(t.val-base.val)>38||t.col===base.col)continue;
      if(adjacent.filter(s=>s&&s.col===t.col).length>=3){paint=t;break}
    }
    const {key,shade}=paint, cols=materials[key];
    const cloth=!['peach','pearl','umber','flax','chestnut','leather','auburn','silver','shade','linen'].includes(key);
    const q=adjacent.filter(t=>t&&t.key===key).length;
    const lit=adjacent.slice(0,2).some(t=>t&&(t.key==='ink'||t.val+53<paint.val));
    const step=lit && cloth && q>=2 && shade>0 && shade<cols.length-1 && paint.val>62 &&
      adjacent.some(t=>t&&t.key===key&&t.shade===shade);
    result[p]=step?cols[shade+1]:paint.col;
  }
  lockLight(job,race,m,result);
  const pin=stitch(job,race,f,m,result);
  return {pixels:result,pin};
}

// Use gen_mates.py's native indexed, unfiltered PNGs. Avoid any library
// quantisation, colour correction or antialiasing on either side of the pass.
const width=W*COLS*Z, height=H*ROWS*Z, pitch=width+1;
function readIndexed(file){
  const b=fs.readFileSync(file), chunks={}, idat=[];
  for(let i=8;i<b.length;){
    const n=b.readUInt32BE(i), tag=b.toString('ascii',i+4,i+8), data=b.subarray(i+8,i+8+n);
    assert.equal(crc32(b.subarray(i+4,i+8+n)),b.readUInt32BE(i+8+n),'PNG checksum in '+file);
    if(tag==='IDAT')idat.push(data); else chunks[tag]=data;
    i+=n+12;
  }
  const {IHDR,PLTE,tRNS}=chunks;
  assert.equal(IHDR.readUInt32BE(0),width);
  assert.equal(IHDR.readUInt32BE(4),height);
  assert.equal(IHDR.toString('hex',8),'0803000000','Expected gen_mates.py 8-bit indexed output');
  const bytes=inflateSync(Buffer.concat(idat));
  assert.equal(bytes.length,pitch*height);
  for(let i=0;i<height;i++)assert.equal(bytes[i*pitch],0,'Expected PNG scanline type 0');
  const colours=Array.from({length:PLTE.length/3},(_,i)=>tRNS[i]===0?null:Array.from(PLTE.subarray(i*3,i*3+3)));
  return {colours,bytes,IHDR};
}
function chunk(name,bytes){
  const out=Buffer.alloc(bytes.length+12);out.writeUInt32BE(bytes.length);out.write(name,4);
  bytes.copy(out,8);out.writeUInt32BE(crc32(out.subarray(4,out.length-4)),out.length-4);return out;
}
function writeIndexed(file,IHDR,bytes,lookup){
  assert(lookup.size<=256);
  const pal=Buffer.alloc(3*lookup.size);
  for(const [col,i] of lookup)if(col>=0)pal.writeUIntBE(col,i*3,3);
  fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',IHDR),
    chunk('PLTE',pal),chunk('tRNS',Buffer.from([0])),chunk('IDAT',deflateSync(bytes,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}
function render(src,dst,job,race){
  const file=job+'_'+race+'.png';
  const {bytes,IHDR,colours}=readIndexed(path.join(src,file));
  const maps=[0,1,2].map(part=>colours.map(rgb=>rgb&&swatch(rgb,job,race,part)));
  const out=Buffer.alloc(bytes.length), lookup=new Map([[-1,0]]);
  let pins=0;
  for(let f=0;f<COLS*ROWS;f++){
    const left=f%COLS*W*Z, top=Math.floor(f/COLS)*H*Z;
    const grid=new Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=(y*Z+top)*pitch+left+1+x*Z;
      grid[y*W+x]=maps[y<55?1:y<73?2:0][bytes[i]];
    }
    const {pixels,pin}=finish(job,race,f,grid); if(pin)pins++;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const p=y*W+x,c=pixels[p];
      assert.equal(c===-1,!grid[p],'Silhouette changed in '+file);
      if(!lookup.has(c))lookup.set(c,lookup.size);
      const v=lookup.get(c), i=(y*Z+top)*pitch+left+1+x*Z;
      for(let j=i;j<i+3*pitch;j+=pitch)out[j]=out[j+1]=out[j+2]=v;
    }
  }
  writeIndexed(path.join(dst,file),IHDR,out,lookup);
  return {pins,colours:lookup.size-1};
}
function main(){
  const [, ,from,to]=process.argv;
  assert(from&&to,'Usage: node finish_mates.cjs input-gm output-gm');
  fs.mkdirSync(to,{recursive:true});
  assert.notEqual(fs.realpathSync(from),fs.realpathSync(to),'Keep the source export intact');
  for(const job of jobs){
    const looks=Array.from({length:8},(_,i)=>render(from,to,job,i+1));
    const sizes=looks.map(x=>x.colours);
    console.log(job,Math.min(...sizes)+'-'+Math.max(...sizes)+' colours, '+looks.reduce((s,l)=>s+l.pins,0)+'/96 crests');
  }
}
if(require.main===module)main();
