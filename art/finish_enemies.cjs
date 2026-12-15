#!/usr/bin/env node
'use strict';
// Ventures bestiary, finishing pass for the original m and mt PNGs.
// Node 22.15+. Run once against an unmodified sheet archive into a NEW folder:
// node art/finish_enemies.cjs ../original/assets/ventures ../finished/assets/ventures
// Only paints on occupied pixels of the original game grid. All coordinates refer
// to that grid before the 4x nearest-neighbour enlargement for the app.
const fs = require('node:fs');
const path = require('node:path');
const { inflateSync, deflateSync, crc32 } = require('node:zlib');
const check = (cond, message) => { if (!cond) throw new Error(message); };
const header = Buffer.from('89504e470d0a1a0a', 'hex');
function chunk(type, data) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length);
  b.write(type, 4);
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, b.length - 4)), b.length - 4);
  return b;
}
function readSheet(file, n) {
  const bytes = fs.readFileSync(file);
  const rows = n * 4, stride = rows * 16, idat = [];
  check(bytes.subarray(0,8).equals(header) && bytes.readUInt32BE(16) === rows*4 &&
    bytes.readUInt32BE(20) === rows && bytes.subarray(24,29).toString('hex') === '0806000000',
    'Expected the original 4-frame 8-bit RGBA sheet: ' + file);
  for (let i = 8; i < bytes.length;) {
    const end = i + 8 + bytes.readUInt32BE(i);
    check(crc32(bytes.subarray(i+4,end)) === bytes.readUInt32BE(end), 'Bad PNG: ' + file);
    if (bytes.toString('ascii',i+4,i+8) === 'IDAT') idat.push(bytes.subarray(i+8,end));
    i = end + 4;
  }
  const input = inflateSync(Buffer.concat(idat));
  const poses = Array.from({length:4}, () => new Uint32Array(n*n));
  let old = Buffer.alloc(stride), row = Buffer.alloc(stride), i = 0;
  for (let y=0; y<rows; y++) {
    const f = input[i++];
    check(f <= 4, 'Unknown PNG filter');
    for (let x=0; x<stride; x++) {
      const a = row[x-4] || 0, b = old[x], c = old[x-4] || 0;
      const da = Math.abs(b-c), db = Math.abs(a-c), dc = Math.abs(a+b-2*c);
      const paeth = da<=db && da<=dc ? a : db<=dc ? b : c;
      row[x] = input[i++] + (f===4 ? paeth : f===3 ? (a+b)>>1 : f===2 ? b : f===1 ? a : 0);
    }
    for(let x=0; x<stride; x+=4) {
      const p = row.readUInt32BE(x), pose = poses[Math.floor(x/(n*16))];
      const idx = (y>>2)*n + ((x>>4)%n);
      if (!(x%16) && !(y%4)) {
        check(!p || (p&255)===255, 'Unexpected transparency');
        pose[idx] = p;
      } else check(pose[idx]===p, 'Unexpected subpixel detail: '+file);
    }
    [row, old] = [old, row];
  }
  return poses;
}
function saveSheet(file, poses, n) {
  const ihdr = Buffer.from('00000000000000000806000000','hex');
  ihdr.writeUInt32BE(n*16);
  ihdr.writeUInt32BE(n*4,4);
  const stride = 1+n*64, data = Buffer.alloc(stride*n*4);
  for (let y=0;y<n;y++) {
    let i = y*4*stride + 1;
    for (const pose of poses) for (let x=0;x<n;x++) {
      const p = pose[y*n+x];
      for(let k=0;k<4;k++) i = data.writeUInt32BE(p,i);
    }
    for(let k=1;k<4;k++) data.copy(data,i+(k-1)*stride,i-stride,i);
  }
  fs.writeFileSync(file,Buffer.concat([header,chunk('IHDR',ihdr),
    chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}

const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
const rgb = p => [p>>>24,(p>>>16)&255,(p>>>8)&255];
const pack = c => ((((Math.round(clamp(c[0],0,255))<<24) |
 (Math.round(clamp(c[1],0,255))<<16) | (Math.round(clamp(c[2],0,255))<<8) | 255))>>>0);
const mix = (a,b,w) => a.map((v,i)=>v+(b[i]-v)*w);
const value = c => .27*c[0]+.55*c[1]+.18*c[2];
const color = str => parseInt(str+'ff',16);
const INK=color('110f21'), MT=color('1c1420'), M=color('1e1422');
// Seven-step ramps. Reflected light shifts the lower half into cool shadows.
const paints = {
  amber:  '241732 502341 96363a d86927 f8a638 ffde73 fff6d2',
  gold:   '241630 51213b 994538 d0812d f5b844 ffee83 fffff0',
  terra:  '221733 53273d 8b383b c55a3d f09252 ffce89 fff0cb',
  coal:   '140f25 29203b 433957 69617b 9c94a0 d4c7b6 fff5de',
  pearl:  '181630 323062 514c8b 867caa b6b1d8 e8dae8 fffde2',
  ash:    '181429 342848 58455b 886767 b69b86 e6d1ad fff5d6',
  bronze: '231731 462236 773a3b a95839 d68a4d ffca75 fff2c7',
  sand:   '241833 52304c 834649 b67755 e7ab6b ffdb94 fff7d4',
  moss:   '151b30 223744 415644 798339 b6b747 e2e87a fffbd2',
  leaf:   '171a33 1b3d3d 236241 4b943a 91c943 cdec74 fff8c2',
  jade:   '141932 213548 225954 308c70 4cc68d 9ef2a9 eaffd1',
  sea:    '171836 20325a 205879 288ba3 3ecdc2 a5f6eb ffffe2',
  steel:  '161329 2b2245 42446a 546d8b 83abba c6e2d9 fffadf',
  ice:    '191638 262d62 3c5c9a 478fc9 7ecae6 c6f8fa fffff0',
  blue:   '15102f 29205a 3d3a92 4166c0 5babee a2e7fc f5ffeb',
  violet: '1c1233 372050 5d3284 9050ba b688de edbbff fff8f1',
  plum:   '23112e 45204d 75345a ae517a e481a4 ffc5b7 fff8db',
  red:    '23112e 502044 8c1f3c cf302e fa6340 ffb86b fff5b6',
  bloom:  '23102e 542149 902657 ce4174 fc7787 ffba9a fff6d1'
};
for (const key of Object.keys(paints)) paints[key] = paints[key].split(' ').map(color);
function ramp(tint,t) {
  const a = paints[tint], l = clamp(t)*6, i = Math.min(5,Math.floor(l));
  return mix(rgb(a[i]),rgb(a[i+1]),l-i);
}
const flash = p => pack(mix(rgb(p),[255,249,238],.56).map(x=>x+15));
const pigment = Object.fromEntries(Object.entries({
  k:'100d20', n:'302040', d:'573148', b:'955044', t:'da8246', a:'ffb337', g:'ffe56e', w:'fff9da',
  r:'b42437', o:'ff5536', p:'fe977e', f:'f6d4a5', h:'9ef8ff', c:'44c9e1', j:'4790bd', s:'48507a',
  l:'95df57', e:'3f9861', i:'245258', u:'ad8ce1', v:'6e4b9f', z:'f471b4'
}).map(([k,v])=>[k,color(v)]));
// Short pixel stencils, slash-delimited rows. Digits use the individual's own ramp.
// Positions always clip to the existing interior, including moving extremities.
function brushes(src,dst,n,tint,dx=0,dy=0) {
  const colors = {...pigment,...paints[tint]};
  const stamp = (x,y,pattern) => {
    for(const [j,line] of pattern.split('/').entries()) for(let i=0;i<line.length;i++) {
      const u=x+dx+i,v=y+dy+j,index=v*n+u;
      if(u<0 || u>=n || v<0 || v>=n || !src[index] || src[index]===M || src[index]===MT) continue;
      const mark=line[i];
      if(mark!=='.' && mark!==' ') {
        check(colors[mark]!==undefined,'Unknown paint '+mark);
        dst[index]=colors[mark];
      }
    }
  };
  return {stamp,
    eye:(x,y,t='a')=>stamp(x-1,y-1,' kk/k'+t+'k/ 1'),
    spot:(x,y)=>stamp(x-1,y-1,' 5/563/ 32'),
    curl:(x,y)=>stamp(x,y,' 544/54 12/4 32/ 21'),
    fang:(x,y)=>stamp(x,y,'knknk/w.f.w'),
    stripe:(x,y)=>stamp(x,y,'51/.41/..2'),
    flick:(x,y)=>stamp(x,y,' 55/54')
  };
}

// Fallback drawings from ventures_mobs.py. The bob and lunge offsets differ
// per species. Coordinates below follow the face or carapace, not the frame.
const fallback = {
  antlion:['sand',0,-2], bat:['violet',3], bee:['gold',2], beetle:['jade',-1], bird:['bronze',2],
  bomb:['amber',0], buffalo:['bronze',-1], bugard:['steel',1], cactuar:['leaf',2], cockatrice:['gold',2],
  coeurl:['gold',-1], crab:['red',1], crawler:['moss',-1], dhalmel:['sand',-1], eye:['plum',2],
  flea:['bronze',-6], fly:['jade',2], flytrap:['bloom',1], funguar:['red',1], ghost:['ice',2],
  gigas:['sand',1], goblin:['moss',1], goobbue:['moss',1], hound:['coal',-1], leech:['plum',0,-2],
  lizard:['leaf',-1], mamool:['jade',1], mandragora:['gold',-2], manta:['ice',3], opo:['bronze',1],
  pugil:['ice',1], puk:['jade',2], rabbit:['ash',-1], raptor:['ice',-1], sahagin:['sea',1],
  sapling:['leaf',0], scorpion:['terra',-1], sheep:['ash',-1], skeleton:['ash',1], slime:['leaf',0],
  snoll:['ice',1], spider:['plum',-1], tonberry:['bronze',1], uragnite:['sand',1], weapon:['violet',2],
  worm:['terra',-1,-4], yagudo:['blue',1]
};
function fallbackPaint(src,name,f) {
  const [tint,bob,lunge=0]=fallback[name], n=32, attack=f===2;
  const dx=attack?-2:0,dy=f===1?bob:attack?lunge:0;
  const body=(x,y)=>x>=0&&x<n&&y>=0&&y<n&&src[y*n+x]&&src[y*n+x]!==M;
  const dst=src.map((p,i)=>{
    if(!p || p===M) return p?INK:0;
    const x=i%n,y=i/n|0;
    let [r,g,b]=rgb(p).map(c=>f===3?Math.max(0,c-105):c);
    let dye=tint;
    if(r>g*1.32 && g>b*.59 && g<b*1.75) dye='red';
    else if(g>r*1.24 && g>b*1.22 && !['moss','jade'].includes(tint)) dye='leaf';
    else if(r>b*1.36 && r>g*1.11 && !['bronze','amber','gold','terra','red','sand','ash'].includes(tint)) dye='bronze';
    else if(b>r*1.6 && b>g*1.13 && !['blue','violet'].includes(tint)) dye='ice';
    else if(Math.min(r,g,b)>175 && Math.max(r,g,b)-Math.min(r,g,b)<46) dye=b>r?'ice':'ash';
    const v=value([r,g,b])/255;
    const high=(!body(x-1,y)||!body(x,y-1)),low=(!body(x,y+1)||!body(x+1,y));
    const shoulder=(!body(x-2,y-2)||!body(x-3,y-1));
    const flank=(!body(x+1,y+2)||!body(x+3,y+2));
    let level=v*.78+.08 + (high?.15:shoulder?.08:0) - (low?.26:flank?.135:0);
    if(high&&low)level=v*.73+.11;
    if(v<=.17)level=.07;
    return pack(mix(ramp(dye,Math.round(clamp(level)*8)/8),[r,g,b],.22));
  });
  const {stamp:S,eye:E,flick:F,spot:P,stripe:T,curl:C,fang:A}=brushes(src,dst,n,tint,dx,dy);
  switch(name) {
    case 'antlion':
      S(4,19,'  5443/ 42 12/ kdok1/ 1112/4.112/ 4..1');
      S(13,19,'544421 55421/ 3  421  32/  31 21  21/  21 21 21/  21 2121/  11 211/ 31121'); F(16,18); break;
    case 'bat':
      S(12,10,' v    v/ z.33 z/ 3.21.3/ kk..kk/ gwk kwg/ 1kkk1/  w.w/  543/   3');
      if(f%2===0){ S(3,6,'4/ 53/  43/  2 43/  2  43/  2 2 43/   2 2'); S(19,6,'         5/       45/      43/     42 2/    42  2/  432 2 2/ 42 2 2'); }
      break;
    case 'bee': case 'fly': {
      const fly=name==='fly', up=f%2===0;
      S(fly?5:8,fly?14:15,fly?'ro.ro/wr.wr/rk.rk/11.11':' or/ wro/ rrk/ kk');
      S(fly?18:15,up?7:10,'  wwhh/ w  h c/w  h c/ h hc/  cjj/  js');
      if(fly){S(13,16,'e4i 4i 4i 4i/ 3i 3i 3i 31/  1  1  1 1'); F(14,7);}
      else S(14,16,'6g.21.5g.21.5/54.10.54.10.4/43.10.43.10.3/32.10.32.10.2');
      break;
    }
    case 'beetle':
      E(7,23,'o'); S(10,19,'  5665431 5543/ 54  4 41 3 432/54   3 31 2  32/4  54  31 2  21/3 41   21  21/2 1  3221  11'); break;
    case 'bird': case 'cockatrice':
      S(5,13,'  6554/ 6kk12/  wk13/   43/  654/    55'); S(10,19,'655/ 554/  65443/    4443');
      S(14,16,'  532 532/ 432 532/421 532 43/   321 32/  211 21'); if(f%2===0)S(19,11,'    54/   541/  541/ 541/541'); break;
    case 'bomb':
      S(8,9,'  gwwg/ gwg   g/ g   a g/   3 3  a  33/  rr3    33rr/  kkk3   rkk/  wkkk  kkw/  kkgk  kgk/   11    11/  kkkkkkkkk/  wf.kfk.fw/   fk1k1kf/   knornk/    1111');
      S(21,10,' g/  a/ a 3/ a 3/  32/ 32/ 32/  2'); break;
    case 'buffalo':
      S(4,16,' 53 42/ kk121/ ok12/ 1 2  3/ 341 2/  1121/  kk'); S(10,11,'  55 54/ 54 4321/ 3 3211/  21 1/ 21  1/ 1 21/   1');
      S(16,16,'  432  43/ 432  4321/ 32  321/ 2  321 21/   21  21/  1'); break;
    case 'bugard':
      E(6,13,'g'); A(4,17); S(10,9,' 554/54 32/4  21/3  1/ 21/ 1');
      for (const x of [15,20,25]) S(x,13,' 54/54 32/3 32/ 21/ 1'); S(12,21,' 5  5  5  5/41241241241/ 21 21 21');break;
    case 'cactuar':
      S(12,9,' k   k/ k   k/ 1   1/  111/  kkk/ 1kkk1/  111/    3/ 5  3 2/ 4  3 2/ 4  3 2/ 3  2 1/ 3  2');S(14,6,'ag/ or');break;
    case 'coeurl': case 'hound':
      E(6,16,name==='coeurl'?'c':'o'); A(4,19); S(9,13,'  f/ 33/  31/  11/   1/   51/   41/    1');
      for(const x of [14,19,23]) S(x,16,name==='coeurl'?'11/ 11/ 11/  1/   1':'42/ 42/  1/  1');
      S(13,22,'6554/  55444/     433');break;
    case 'crab':
      S(11,19,'  56gg54/ 65  ..43   5/54.2..32..53/ 3 1  21  2/  32 11 21/  2111121/   56554/    321');
      S(1-(attack?4:0),16,'54/4443/11111/5321/32'); S(11,14,'k    k/g    g'); break;
    case 'crawler':
      S(4,21,' kk  4/ kkw 1/ 112 21/   322/ k  21/ 11 1');
      for(const x of [12,17,22]) S(x,21,' 554/54 42/4  32/ 32 21/ 11 21/   21/  11');break;
    case 'dhalmel':
      S(4,6,' 55/ kk/ wk/  64/  54/  3'); for(const [x,y] of [[9,12],[11,15],[16,17],[20,19],[23,16],[25,20],[14,21]]) S(x,y,'22/211/ 1'); break;
    case 'eye':
      S(10,13,'  fwwww/ wwww  f/wooorw  f/wgwkkow  s/wokkkow s/wrkkkr s/ worrss/  ss11'); S(14,10,'55554/   44 42'); S(19,21,'  43/ 42/ 2');break;
    case 'flea':
      E(7,22,'o'); for(const x of [12,16,20]) S(x,19,'54/ 54/  31/  21/  21/  11/ 21/ 1'); break;
    case 'flytrap':
      S(6,10,'   6544 54/  54   32/ 4  5 2  54/4  32  31 32/ 1 11 11 1/ w  w  w  w  w');
      S(8,20+(attack?2:0),'54 544 54/ 544  543/   32'); break;
    case 'funguar':
      S(9,16,'54   f    32/ 54 3   3221/  43432 2111/   211111111'); S(13,22,'nddddbd/wkk.kkw/fwknkwf/ ff ff/   dd');break;
    case 'ghost':
      S(10,10,'  1    1/ 11   11/ kkk  kkk/ wck  wck/ 1k    k/   11/  1kk1/  1kk/   1');
      S(13,21,'  45   3/ 54 3  3/ 4  32  3/ 4  32  3/ 3  21  3/    21');break;
    case 'gigas':
      E(14,5,'o'); S(12,7,' 43 32/kkk1 1/ ff31/  21'); S(10,11,'5432 154 3 554/ 542  13  54/  21  1111/   111   1/   42    1/    1 221');
      S(10,18,'111111111111111/2daaaadddaaaadd/2dgkkabdbgkkabd/21aaab111aaab11/  21 21 21 21 2'); break;
    case 'goblin':
      S(9,11,'1aa1aa1aa1aaa/akkkakkkadffb/akwkakwkadddb/1kok1kok11111/ 111n1112/   33 21/ 1adad1/ 1kdkd1/  1111');
      S(18,21,'faaabbba/bffabbab/bddagaaa/111ab111/4  2  21/   2  1'); S(11,22,'1111111/atgaaab/11b1111'); break;
    case 'goobbue':
      C(10,7); C(15,5); C(18,8); E(11,18,'g'); E(18,18,'g');
      S(9,20,' 1111111111/nnkkkkkkkkkn/kfwkfkwfkwfk/kkkknknkkkkk/ 1111111111/  55454343'); break;
    case 'leech':
      S(4,23,'  po/ oorkr/ rkkkr/  rkr/   d'); for(let x=11;x<=23;x+=3)S(x,22,' 54/1 3/1 2/1 2/1 2/1 1/11');break;
    case 'lizard': case 'raptor':
      E(6,name==='lizard'?21:11,'g'); A(4,name==='lizard'?24:14);
      for(let x=13;x<24;x+=4) T(x,name==='lizard'?21:18);
      S(13,name==='lizard'?25:22,'  54 54 54/ 53 53 53/  21 21'); if(name==='raptor')S(8,13,' 1/ 54/  54/   54/    54/     5');break;
    case 'mamool': case 'yagudo': case 'sahagin': {
      const y=name==='mamool'?5:name==='sahagin'?6:4;
      E(name==='yagudo'?12:11,y+(name==='sahagin'?4:3),'g'); S(15,y+2,' 44/ 43/ 31/ 42/ 32/ 21');
      S(10,y+10,'ag       ga/  fg   gfa/ 11abgb111/  21ag12 2/1aaagwgaaaa/11b1aba1b11/  2 1g12 2/  1 1a11 2/  1 1111 1/  a  a a a');
      if(name!=='yagudo') A(9,y+7);break;
    }
    case 'mandragora':
      S(10,16,'  fwwwwf/ ffff   f/ 11dddd11/ dkfddkfd/ dkdddkdd/  bbbbb/  oo  oo/   fff/   ffff/    54'); S(13,11,'li  el/ ei e/  ee/   i');break;
    case 'manta':
      E(10,16,'g'); S(12,13,'   65/  54 43/ 54  43/54   3  3/4445444444/ 22 21 12/  122211');break;
    case 'opo':
      S(9,14,' fwwf/ffbbf/fkkfb/fkffb/fpffb/ 11b/  f'); C(16,14); S(12,22,' fff/fffff/ fffb/  bbb/   b');break;
    case 'pugil':
      E(10,20,'g'); A(8,23); S(13,18,'43  5  5/ 43 13 13/ 41 2  2/ 31 45 45/ 21  2  2/ 1  45 45/ 21  2  2');S(25,20,'   35/  44/ 22/  34/   34');break;
    case 'puk':
      E(6,14,'g'); A(4,16); S(13,14,'1  354 43/ 1  32 32/  1111111/  54  32/ 54 22/  43');
      if(f%2===0)S(16,7,'      54/     54/    54 1/   53 21/  53 21/ 53 21/43 21');break;
    case 'rabbit':
      S(9,14,'p f/p p/p p/p p/p b');S(7,20,' kkff/ kwb/ pff/  wf/  ff'); S(13,23,'54421  55/ 4421 54/ 321 54/  11 42/    321/   21');break;
    case 'sapling':
      for(const [x,y] of [[11,4],[15,2],[18,5],[10,9],[15,10],[19,9]]) C(x+(f===1?1:0),y);
      E(14,19,'g'); E(17,19,'g'); S(13,22,'21k1k21/ 1111/41  2 1/41  2 1/31  1');break;
    case 'scorpion':
      E(10,23,'o'); S(0,19,'54/1111/42'); for(const x of [13,16,19])S(x,22,'54/ 32/ 21/ 11/ 1'); S(23,10,'4  5/ 4 3/  2 4/   13/    1');break;
    case 'sheep':
      E(6,19,'g'); for(const [x,y] of [[14,15],[18,13],[22,14],[11,20],[16,19],[21,18],[25,19],[14,24],[20,23]])S(x,y,' 666/65 44/6 545/  445');break;
    case 'skeleton':
      S(10,8,' 55434/ 1n 1n/ kk kk/ 1k k1/  fwf/ kfkfk/  43');S(12,16,'41 14/  1/41 14/  1/41 14');break;
    case 'slime':
      S(10,16+(f===1?2:0),'  ww5/ ww5/ 55'); S(10,21,'  1   1/  kk  kk/  kk  kk/  21  21/   111/    55');
      S(18,25,'     4/    4/   43/  43/4432'); break;
    case 'snoll':
      S(11,11,' 1   1/ 11 11/  k  k/  1  1/ aat/aoob'); S(10,18,'32   32/ rrrrrrrr/ booooorr/  1 1 rro/    1  ro/       ro/    1/    1');break;
    case 'spider':
      S(7,20,'11.11.11/gogogok/rkrkrk1/111111/ wf wf/  f f'); S(16,18,'  agga/ agttga/  roor/  1rr1/   rr/  raar/ ragg ar');break;
    case 'tonberry':
      S(10,13,' 554/ 44333222233/1111111111111/1kkkkkkkkkk1/1kggkkkggkk1/ 1agiiiga11/  ieeeeei/  iiiiii/  111111/   4ga3');
      S(3,15,'aaaa/agwa/awwa/agat/tttt'); S(11,24,' 1  52   1/ 1  42   1/ 1  32   1/ 2  32   1/ 2  21   1/aaaabaaabaa');break;
    case 'uragnite':
      E(7,23,'g'); S(15,17,'  544444/ 5  22222/5  2   32/4  2 4421/4  2 2221/4   1111/ 3     2/  22222'); break;
    case 'weapon':
      S(11,7,'  55444/ 5432221/43kkckk31/32khwhk21/ 21kck11/  1111'); S(11,21,'ga   ga   g/bbaagwgaabb/   1ag1/   1111'); break;
    case 'worm':
      S(8,16,' rr/roor/okkr/rkkr/ rr'); S(13-(attack?-2:0),19,'54  54/ 43  43/ 21  21/ 1  21/1  21');break;
    default: throw new Error('Unknown fallback '+name);
  }
  return f===3 ? dst.map(p=>p&&p!==INK?flash(p):p) : dst;
}

// One row per distinct original drawing, then individual paint choices for all
// names that shared it. Coordinates are ornament centre followed by eye centre.
const roster = new Map();
for(const row of `
spider 21 9 19 27  Aht_Urhgan_Attercop:red
wing 26 16 9 20  Akbaba:gold
bud 21 9 14 17  Alraune:red
ring 34 23 17 9  Amphisbaena:bronze Flesh_Eater:red Glacier_Eater:ice Rock_Eater:steel
shell 24 14 13 23  Armet_Beetle:moss Borer_Beetle:terra Locus_Armet_Beetle:violet Nest_Beetle:jade Scarab_Beetle:gold Stag_Beetle:steel
wing 29 8 15 17  Assassin_Fly:leaf Darter:sea Hawker:amber Hornfly:red Monarch_Ogrefly:violet
spider 24 15 20 30  Bark_Spider:leaf
scale 23 26 15 25  Beach_Pugil:bronze
ring 24 22 17 6  Berry_Grub:moss
shell 16 17 9 23  Bigclaw:steel Clipper:sea River_Crab:blue
shell 23 17 13 22  Blazer_Beetle:terra Chamber_Beetle:violet Diving_Beetle:sea
fin 26 13 8 17  Bog_Sahagin:gold Riparian_Sahagin:sea
fin 21 13 9 21  Brook_Sahagin:sea Shore_Sahagin:blue
wool 17 21 6 29  Brutal_Sheep:sand Ornery_Sheep:bronze Wild_Karakul:plum
wool 15 19 7 28  Buffalo:ash Giant_Buffalo:steel
scale 13 25 6 28  Bugard:ash Gigantobugard:terra
spot 21 22 6 7  Bull_Dhalmel:sand Wild_Dhalmel:bronze
wing 14 10 10 26  Bulwark_Bat:bloom Combat:violet
bud 24 11 10 22  Caedarva_Leech:sea Royal_Leech:violet
scale 16 24 7 27  Canyon_Crawler:sand
fur 19 20 10 17  Canyon_Rarab:bronze
scale 24 26 13 22  Carnivorous_Crawler:gold
scale 18 15 6 17  Carriage_Lizard:terra Hill_Lizard:moss Ivory_Lizard:pearl Labyrinth_Lizard:violet Mist_Lizard:sea Rock_Lizard:steel Sand_Lizard:gold Sauromugue_Skink:jade
ring 28 25 21 11  Carrion_Worm:bronze Mold_Eater:jade Moss_Eater:leaf Stone_Eater:steel
ring 27 22 15 7  Cave_Worm:ice
spot 21 26 6 8  Champaign_Coeurl:amber
bud 21 20 7 26  Cherry_Sapling:red
shell 19 16 11 23  Chigoe:gold
wing 22 29 18 32  Citadel_Bats:pearl
fur 25 20 20 11  Coastal_Opo_opo:bronze
wing 23 23 5 29  Cockatrice:plum
wing 24 6 19 10  Colibri:bloom Lesser_Colibri:amber
shell 24 20 7 34  Coralline_Uragnite:ash
scale 17 24 9 13  Crawler:leaf Worker_Crawler:amber
scale 10 18 6 19  Cutlass_Scorpion:ash
wing 25 6 15 18  Damselfly:red
cap 10 16 7 23  Death_Cap:ash
wasp 20 26 10 16  Death_Jacket:gold
wasp 25 24 7 29  Death_Wasp:amber Huge_Wasp:gold Soul_Stinger:violet Volcano_Wasp:red
scale 19 23 8 24  Defoliator:moss Magmatic_Eruca:red Processionaire:leaf
feather 23 19 8 8  Deinonychus:ice Velociraptor:ash
fin 24 13 10 15  Delta_Sahagin:blue Swamp_Sahagin:jade
metal 19 15 13 25  Demonic_Weapon:ash
fin 22 25 11 22  Devil_Manta:amber Flying_Manta:sea Jagil:jade Sicklemoon_Jagil:violet
wing 25 21 17 31  Dire_Bat:coal Dire_Bat_UDT_TC:violet
wing 25 22 10 22  Dodomeki:terra
scale 19 21 10 13  Doom_Scorpion:terra
scale 20 27 5 25  Droma:bronze
scale 19 22 25 25  Eft:terra
moss 13 13 9 18  Elder_Goobbue:ash
bud 19 26 18 27  Exoray:moss
inferno 19 12 11 17  Explosure:red
metal 33 16 22 5  Fallen_Officer:ash
cap 9 18 6 24  Forest_Funguar:amber
fur 15 21 11 17  Forest_Hare:bronze
bud 28 15 10 22  Forest_Leech:bloom Thread_Leech:amber
tiger 19 25 6 30  Forest_Tiger:steel Wajaom_Tiger:coal
shell 18 22 10 29  Fossorial_Flea:amber
wing 16 33 18 36  Funnel_Bats:steel Siege_Bat:violet
wasp 23 23 16 24  Gallinipper:terra
giant 24 14 11 14  Giant_Ascetic:leaf
wasp 20 24 9 15  Giant_Bee:amber Killer_Bee:gold
giant 23 15 15 15  Giant_Hunter:moss Giant_Ranger:leaf
giant 24 21 18 22  Giant_Trapper:moss
gob 20 10 8 13  Goblin_Ambusher:bronze Goblin_Furrier:jade
gob 17 12 8 16  Goblin_Bouncer:steel Goblin_Butcher:terra Goblin_Smithy:gold
gob 22 18 13 21  Goblin_Miner:amber Goblin_Poacher:moss Goblin_Reaper:violet
gob 17 12 8 16  Goblin_Mugger:jade Goblin_Robber:violet
gob 18 11 8 14  Goblin_Tinkerer:amber
moss 14 14 8 18  Goobbue_Farmer:violet
shell 19 17 13 23  Greatclaw:amber
wing 27 26 18 36  Greater_Gaylas:plum
scale 21 22 12 20  Greater_Pugil:bronze Makara:sea
ghost 19 13 9 17  Haunt:violet
slime 17 28 17 19  Hecteyes:blue
spider 20 15 17 25  Huge_Spider:pearl
feather 21 24 9 13  Hunting_Raptor:moss Nival_Raptor:ice
shell 23 13 17 19  Ironshell:steel Robber_Crab:sea Robber_Crab_SSG:violet Rock_Crab:bronze
cap 13 16 7 22  Jugner_Funguar:amber Mycohopper:red
bud 18 9 23 18  Korrigan:steel Mourioche:violet Sylvestre:jade Witch_Hazel:plum
scale 21 29 13 28  Land_Pugil:bronze
ring 27 26 15 5  Locus_Tomb_Worm:violet Tomb_Worm:terra
wool 19 19 5 25  Mad_Sheep:ash Tavnazian_Sheep:pearl Wild_Sheep:sand
bud 23 7 11 16  Mandragora:moss Yuhtunga_Mandragora:jade
wasp 23 25 9 12  Maneating_Hornet:gold
wing 19 8 18 9  Mantrap:moss
wing 25 19 7 18  Marsh_Murre:sea
fin 29 20 20 26  Marsh_Sahagin:bloom Rivulet_Sahagin:sea
spot 20 22 7 7  Master_Coeurl:red
tiger 21 19 8 16  Mauthe_Doog:moss
scale 18 9 10 10  Maze_Lizard:bronze White_Lizard:ice
wing 28 9 16 22  Mindgazer:amber
wing 26 29 17 33  Moon_Bat:steel
slime 15 17 0 0  Mountain_Clot:red
ring 27 23 13 6  Mountain_Worm:amber
slime 12 10 0 0  Mousse:sand
scale 19 12 8 13  Mushussu:moss
cap 11 15 7 23  Myconid:leaf
fur 20 20 15 12  Old_Opo_opo:amber
feather 22 24 10 9  Peryton:moss
scale 23 24 11 17  Phlebotomic_Slug:terra
fur 18 20 10 13  Polar_Hare:pearl
scale 21 25 12 24  Pug_Pugil:terra
wing 19 23 8 30  Puk:terra Puktrap:jade
bud 24 6 11 12  Pygmaioi:amber
scale 21 24 15 24  Razorjaw_Pugil:jade
spider 20 11 18 25  Recluse_Spider:amber
cactus 18 11 17 12  Sabotender_Sediendo:leaf
wing 28 9 17 18  Sadfly:sea Skimmer:moss
fur 18 23 12 23  Sand_Hare:amber
fur 16 24 9 22  Savanna_Rarab:terra
slime 15 18 0 0  Slime_Mold:bronze
shell 21 15 13 24  Snipper:steel
inferno 17 9 8 18  Snoll:ice
scale 23 27 10 20  Soldier_Crawler:gold
fur 17 20 11 12  Steppe_Hare:ash
bud 25 22 9 25  Strolling_Sapling:amber
wing 26 16 10 25  Tabar_Beak:bronze
cloak 25 24 15 13  Tonberry_Beleaguerer:leaf
cloak 26 21 10 18  Tonberry_Creeper:moss
cloak 21 23 18 17  Tonberry_Hexer:leaf
cloak 23 21 17 14  Tonberry_Slasher:moss
cloak 22 18 10 17  Tonberry_Trailer:leaf
wing 26 21 8 17  Toucan:bloom
shell 23 22 10 24  Tracer_Antlion:bronze Tracker_Antlion:steel
bud 22 25 10 24  Treant_Sapling:bronze
tiger 19 26 6 30  Uleguerand_Tiger:jade
fur 17 22 11 13  Variable_Hare:pearl
bud 21 21 8 24  Walking_Sapling:amber
metal 21 16 20 10  Wendigo:ash
fur 18 18 10 14  Wingrats:gold
wasp 24 25 11 17  Worker_Pephredo:amber
robe 25 18 20 9  Yagudo_Conquistador:terra Yagudo_Herald:violet
robe 23 13 21 8  Yagudo_Drummer:steel Yagudo_Lutenist:amber
robe 27 23 21 18  Yagudo_Interrogator:coal
robe 24 15 20 10  Yagudo_Oracle:red
robe 22 13 20 8  Yagudo_Prior:gold
robe 20 16 18 10  Yagudo_Zealot:violet
wasp 19 27 6 18  Yhoator_Wasp:amber
fur 23 26 18 20  Young_Opo_opo:ash
feather 21 25 26 6  Zhayolm_Apkallu:leaf
wing 28 13 12 17  Zu:bloom
`.trim().split('\n')) {
  const [detail,x,y,u,v,...entries] = row.trim().split(/\s+/);
  entries.forEach((item,index)=>{
    const [name,tint]=item.split(':');
    check(!roster.has(name) && paints[tint],'Bad bestiary entry: '+name);
    roster.set(name,{detail,x:+x,y:+y,u:+u,v:+v,tint,index});
  });
}

// Silhouette-specific markings at original scale. Rim lights and creases
// follow natural breaks in shell, plate, wing, hair or cloth.
function ornament(src,dst,style) {
  const {detail,x,y,u,v,tint,index}=style;
  const {stamp:S,eye:E,flick:F,spot:P,stripe:T,curl:C}=brushes(src,dst,40,tint);
  const gem=['ice','blue','steel','sea','violet','jade'].includes(tint)?'h':'g';
  const jewel=['ice','blue','sea','jade'].includes(tint)?'a':'c';
  switch(detail) {
    case 'spider':
      S(x-6,y-4,'   66544/  55  43/ 54    31 4/54  32  43/4  3211 43/   212  32/  3212232/  21  21');
      S(u-2,v-1,'krokork/ rkkrk/  f f'); return;
    case 'wing':
      S(x-4,y-3,'     54/    543/   542 4/  542 43/ 532 43/431 432/32 432/  32');
      break;
    case 'bud':
      S(x-4,y-3,'     65/    544/   54 2/  53 2/ 43 2/ 31/21');
      S(x-5,y-2,'54/ 54/  43/  31/   2');break;
    case 'ring':
      S(x-2,y-5,'54543/3.32/ 21/    32/ 5654/5.443/ .32/ .21/  1/ 554/4443');break;
    case 'shell':
      S(x-6,y-3,'    655544/  65 44  32/ 54   42  32/54.  4311 31/  4321    2/321   5443/  4321');
      if(index%2)T(x+3,y); else P(x+3,y+1);break;
    case 'scale':
      S(x-5,y-3,' 554   54/54 32 5 32/4  214  21/  54   54/ 5 32 5 32/4  214  21/ 32  32');
      if(index%2)T(x+4,y+1); break;
    case 'fin':
      S(x-4,y-5,'    6554/   54/  43  54/ 43 54/ 3243  54/ 243 54/ 2243/ 123 54/  121');break;
    case 'wool':
      C(x-5,y); C(x,y-4); C(x+3,y+2); S(x-3,y+6,'3 4 4 3/ 21312');break;
    case 'fur':
      S(x-4,y-3,'54  54/4 54 43/ 43 43/ 3 43 43/  32  32/  2 32 1/    21');
      break;
    case 'spot':
      for(const [a,b] of [[-4,-3],[1,-2],[-2,1],[4,1]]) S(x+a,y+b,'32/211/ 1');
      break;
    case 'cap':
      S(x-6,y-3,'    65555/  65  54/ 54  wff  54/54    f  54/4   32  32/2221111111');
      break;
    case 'wasp':
      S(x-4,y-4,'  55543/ 43  43/11   32/  11111/ 55  21/ 45543/   321');
      break;
    case 'feather':
      S(x-4,y-3,' 54/  54 54/ 1 43 43/ 21 43 43/  21 32 3/   21 21/    1');break;
    case 'metal':
      S(x-5,y-2,'   wh/  hc/ cj   a/ j   aga/     ba/  43321');break;
    case 'moss':
      S(x-6,y-3,'   l   l/  le  le l/ le  el le/lei le le/ ee iiie/  i  ii');
      S(u-2,v+5,' 111111111/kkkkkkkkkk/ wf wf fw/  f  f');
      break;
    case 'inferno':
      S(x-5,y-3,'     6/  5 654  5/ 54 54 54/ 5434 43/4342 42/ 32 32');
      S(u-2,v-1,'111/ kkk/  65k/   4k'); S(u+5,v-1,'  111/ kkk/ k56/ k4');return;
    case 'tiger':
      for(const i of [-5,0,5]) S(x+i,y-3,' 21/ 112/  12/  21/   1/   2');
      S(u-2,v+3,'kkk/f w');break;
    case 'giant':
      S(x-6,y-4,' 55     54/54 32  54 32/   21     32/    11  21/ 321  11/   321/   2 1/  2 11');
      S(x+2,y+6,'11111/aagaa/1gkg1/1aga1');break;
    case 'gob':
      // Brass seams, pack clasp, goggles and an articulated respirator.
      S(x-5,y-5,'  65444/ 54   32  5/54   32 54/4   32 32/32111aatttt/  21 ag11/   21ab11/   43 21/   32111');
      S(u-2,v-2,'  aa/ akkba/bkw'+jewel+'ba/bk'+jewel+'jba/ bbbd/  11/ aadaa/1kdkdk/ 1111');
      break;
    case 'ghost':
      S(x-5,y-4,' 65 65 65/54 54 54/4 43 43 43/  32 32 32/  21 21 21/  1  1  1'); break;
    case 'slime':
      S(x-6,y-4,'     56554/   654  54/  54   43/ 54  443/54     4/4   54/   43/  43');
      if(u===0)S(x-4,y+6,'      54/ 54  43/43 32 543/ 21   32');break;
    case 'cactus':
      S(x-2,y+2,' 1/ k/ 1/3 4 3/4 3 2/4 3 2/4 3 2/3 3 2');break;
    case 'cloak':
      S(x-5,y-4,'  554  5/ 54 2 54/ 4 21 4/ 3 21 3/  21111/ttagaaa/21ab111/  21 3');
      S(u-1,v-1,'kkk/kgw/kag/ 1');return;
    case 'robe':
      S(x-5,y-4,'  554/ 54  443/4 43  221/  211 111/aattaa  1/2  aga111/1  a'+jewel+'a/   ba/   11');break;
    default:throw new Error('Unrecognised ornament: '+detail);
  }
  if(u && detail!=='gob') E(u,v,gem);
}

// Map the source values to stepped ramps per individual. Retain secondary
// materials, for instance the wings, fur and saddle of a multi-colour drawing.
function paintNamed(src,style) {
  const {tint,index}=style;
  const light = [...src].filter(p=>p&&p!==MT).map(p=>value(rgb(p))).sort((a,b)=>a-b);
  const low=light[Math.floor(light.length*.025)],high=light[Math.floor(light.length*.975)];
  const range=Math.max(high-low,36);
  const lut=new Map([[0,0],[MT,INK]]);
  const dst=src.map(p=>{
    if(!lut.has(p)) {
      const c=rgb(p),l=value(c), k=clamp((l-low)/range);
      const step=clamp(Math.round(12*(.12+.82*(k**.88))),1,12)/12;
      const original=c.map(v=>step*234+(v-l)*1.32);
      const strength=index? .76 : .46;
      const w=strength * (1-.25*clamp((Math.max(...c)-Math.min(...c)-75)/85));
      const art=mix(original,ramp(tint,step),w);
      const hue=step<.46?[30,22,51]:[255,244,213];
      lut.set(p,pack(mix(art,hue,Math.abs(step-.46)*.27)));
    }
    return lut.get(p);
  });
  ornament(src,dst,style);
  return dst;
}
// Match each source row, including the exactly repeated nearest-neighbour
// rows in the breathing pose. New markings then squash and translate with the
// sprite and do not drift. Do not assume every lunge got the full 3px offset.
function namedSheet(poses,name) {
  const n=40,base=poses[0],art=paintNamed(base,roster.get(name));
  const posesOut=[art];
  const shift=p=>p===MT||!p?p:pack(rgb(p).map(v=>v+110));
  for(let f=1;f<4;f++){
    const dst=new Uint32Array(n*n);
    const dx=f===1?[0]:f===2?[-3,-2,-1,0]:[1,0];
    for(let y=0;y<n;y++) {
      const row=poses[f].subarray(y*n,(y+1)*n);
      if(!row.some(Boolean))continue;
      let found=false;
      for(const off of dx) for(const sy of f===1?[y-1,y]:[y]) {
        if(found||sy<0) continue;
        const at=(sheet,x)=>x-off<0||x-off>=n?0:sheet[sy*n+x-off];
        if(!row.every((p,x)=>p===(f===3?shift(at(base,x)):at(base,x)))) continue;
        for(let x=0;x<n;x++){
          const val=at(art,x);
          dst[y*n+x]=f===3&&val&&val!==INK?flash(val):val;
        }
        found=true;
      }
      check(found,'Pose mismatch: '+name+' / '+f+' row '+y);
    }
    posesOut.push(dst);
  }
  return posesOut;
}
function main() {
  const [input,out]=process.argv.slice(2);
  check(input&&out&&path.resolve(input).toLowerCase()!==path.resolve(out).toLowerCase(),
    'Supply original and separate destination asset roots (parents of m and mt).');
  for(const group of ['m','mt']) {
    const srcDir=path.join(input,group), dstDir=path.join(out,group);
    const named=group==='mt',n=named?40:32;
    const files=fs.readdirSync(srcDir).filter(f=>f.endsWith('.png')).sort();
    check(files.length===(named?roster.size:Object.keys(fallback).length),'Unexpected roster: '+srcDir);
    fs.mkdirSync(dstDir,{recursive:true});
    check(fs.realpathSync(srcDir).toLowerCase()!==fs.realpathSync(dstDir).toLowerCase(),'Input and output must differ');
    for(const file of files) {
      const name=file.slice(0,-4),poses=readSheet(path.join(srcDir,file),n);
      check(named?roster.has(name):Object.hasOwn(fallback,name),'Missing recipe: '+name);
      const result=named?namedSheet(poses,name):poses.map((p,f)=>fallbackPaint(p,name,f));
      check(result.every((p,f)=>p.every((c,i)=>(c&255)===(poses[f][i]&255))),'Alpha changed: '+name);
      saveSheet(path.join(dstDir,file),result,n);
    }
    console.log(group+': '+files.length+' sheets / '+(files.length*4)+' frames painted');
  }
}
main();

