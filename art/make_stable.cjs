/**
 * Sunrise at Biscuit's stable. node art/make_stable.cjs [--kit path/to/FFXISOLO] [--check]
 * All artwork is on the same pixel grid as art/make_biscuit.cjs.
 * pngjs comes with Expo. No graphics library needed on device.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { dog } = require('./make_biscuit.cjs');
const { PNG } = require('pngjs');
const dir = path.join(__dirname, '..', 'assets', 'stable');
const check = process.argv.includes('--check');
if (!check) fs.mkdirSync(dir, { recursive: true });

const ink = '28192f', white = 'fffbe2', honey = 'ffdb63';
const colors = new Map();
function canvas(width, height) {
  const data = Buffer.alloc(width * height * 4);
  function pixel(x, y, color) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (!colors.has(color)) {
      assert.match(color, /^[a-f0-9]{6}$/);
      colors.set(color, parseInt(color + 'ff', 16));
    }
    data.writeUInt32BE(colors.get(color), 4 * (x + y * width));
  }
  function box(c, x, y, r, b) {
    for (let j = y; j <= b; j++) for (let i = x; i <= r; i++) pixel(i, j, c);
  }
  function oval(c, x, y, rx, ry) {
    for (let j = Math.ceil(y - ry); j <= y + ry; j++) for (let i = Math.ceil(x - rx); i <= x + rx; i++)
      if (((i-x)/rx)**2 + ((j-y)/ry)**2 <= 1) pixel(i, j, c);
  }
  function line(c, ...xy) {
    for (let i = 2; i < xy.length; i += 2) {
      const x = xy[i-2], y = xy[i-1], dx = xy[i]-x, dy = xy[i+1]-y;
      const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let n = 0; n <= steps; n++) pixel(x + Math.round(dx*n/steps), y + Math.round(dy*n/steps), c);
    }
  }
  function poly(c, ...xy) {
    const ys = xy.filter((_, i) => i%2);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < xy.length; i += 2) {
        const j = (i+2) % xy.length, a = xy[i+1], b = xy[j+1];
        if ((a <= y && y < b) || (b <= y && y < a)) xs.push(xy[i] + (xy[j]-xy[i]) * (y-a)/(b-a));
      }
      xs.sort((a, b) => a-b);
      for (let i = 1; i < xs.length; i += 2) box(c, Math.ceil(xs[i-1]), y, Math.floor(xs[i]), y);
    }
    line(c, ...xy, xy[0], xy[1]);
  }
  function paste(src, x, y, u=0, v=0, w=src.width, h=src.height, scale=1, step=1) {
    for (let j = 0; j < h*scale; j++) for (let i = 0; i < w*scale; i++) {
      const tx = x+i, ty = y+j;
      if (tx<0 || tx>=width || ty<0 || ty>=height) continue;
      const at = ((v+Math.floor(j/scale))*src.width + u+Math.floor(i/scale))*step*4;
      if (src.data[at+3]) data.writeUInt32BE(src.data.readUInt32BE(at), 4 * (tx + ty*width));
    }
  }
  return { data, width, height, pixel, box, oval, poly, line, paste };
}

const tiles = {};
function save(name, art, scale=4) {
  tiles[name]=art;
  const file = path.join(dir, name+'.png');
  const out = canvas(art.width*scale, art.height*scale);
  out.paste(art, 0, 0, 0, 0, art.width, art.height, scale);
  if (check) {
    const old = PNG.sync.read(fs.readFileSync(file));
    assert(old.width === out.width && old.height === out.height && old.data.equals(out.data), 'Rebuild '+file);
  } else fs.writeFileSync(file, PNG.sync.write(out));
}

function dice(seed) {
  return n => Math.floor((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) * n / 4294967296);
}

function stable() {
  const art = canvas(200, 116);
  const { box, line, poly, pixel, oval } = art, rand = dice(57);
  const wood = '603139', shade = '422438', red = '9f4d39', oak = 'cd7744', sun = 'f4ab58';
  // The valley through the open stall. Pale ridges, a high keep and a fenced paddock.
  box('58adcf',0,0,199,115);
  box('74d1db',0,23,199,46);
  box('b4e5d1',0,36,199,57);
  for (const [x,y] of [[67,27],[81,30],[127,25],[103,40],[49,40],[146,36]]) {
    oval('fdf1bf',x,y,11,1); oval('fdf1bf',x+2,y-1,5,3);
    oval('fff8d7',x+5,y-3,4,2); box('dff4d8',x-14,y+1,x+3,y+1);
  }
  poly('7babb7',34,45,57,28,70,40,81,36,97,46,120,30,139,44,151,29,163,42,163,65,39,65);
  poly('6188a0',36,38,61,48,76,44,90,49,115,39,133,43,152,35,162,60,30,60);
  poly('e4edcc',50,36,57,28,64,35,59,33,57,35,56,32);
  poly('ffecc2',113,36,120,30,128,36,122,34,119,35,118,33);
  line('90c2ba',98,43,109,38,111,38,117,34);
  for (const [x,y,r] of [[91,37,3],[81,39,2],[87,32,2],[97,39,2]]) {
    box('776b90',x-r,y,x+r,52); box('f5c893',x-r,y,x,49);
    line('564675',x+1,y+2,x+1,y+4);
    poly('764168',x-r-1,y,x,y-7,x+r+1,y); poly('d55a54',x-r-1,y,x,y-7,x,y);
    line('ffac6c',x-r,y-1,x,y-6); pixel(x,y-7,'fff7c6');
    line('fff2bd',x-r,y+1,x-1,y+1);
    pixel(x-1,y+4,'855775'); pixel(x-1,y+5,'855775');
  }
  box('80445c',87,21,87,26); box('ed6c5a',88,21,93,22); pixel(91,23,'ed6c5a');
  for(const [x,y] of [[65,22],[70,20],[76,24],[135,29]]) {
    line('5280a1',x-2,y-1,x,y,x+2,y-1);
  }
  for (let x=39; x<157; x+=3) {
    const y=45+Math.floor(3*Math.sin(x/12))+rand(4);
    oval('34757d',x,y+5,6,8);
    oval('529a79',x,y,4,4);
    pixel(x,y-3,'a6d16a');
  }
  box('95bc55',0,53,199,81); box('cfdb63',0,54,199,58);
  for(let i=0;i<90;i++) {
    const x=40+rand(116), y=54+rand(10);
    box(i%3 ? 'efdb6a':'62a55f',x,y,x+rand(5),y);
  }
  box('86453d',44,61,155,66); box(sun,44,61,155,61); box('b87642',44,62,155,63);
  for (let x=49;x<155;x+=26) {
    box(wood,x,56,x+4,79); box('c47943',x+1,57,x+3,76); box('fed677',x+1,56,x+3,57);
    box('944637',x+3,60,x+3,78);
  }
  // Sunlit planks and straw.
  box(shade,0,77,199,115);
  for(let y=77;y<116;y+=9) {
    box('874638',0,y,199,y+7); box('a95539',0,y+1,199,y+2);
    const x=21+rand(31);
    line(wood,x,y,x-3,y+7); line(wood,x+116,y,x+119,y+7);
    poly('d9793e',56,y,153,y,164,y+7,49,y+7);
    box('f49948',57,y,150,y+1);
    for(let i=0;i<29;i++) {
      const px=rand(198),py=y+rand(7);
      box(px<50||px>162 ? wood:'b95c37',px,py,px+rand(10),py);
    }
  }
  for(let i=0;i<125;i++) {
    const x=rand(200),y=80+rand(36);
    line(['d27b39','ffb449','fcdc76','974134'][i%4],x,y,x+2+rand(7),y+rand(5)-2);
  }
  for(const [x,w] of [[61,33],[136,38]]) {
    oval('853d35',x,102,w,7); oval('552a37',x,103,w-5,5);
  }
  // Flowers in the paddock, sunlit joinery and a few curled pieces of straw.
  for(let x=52;x<151;x+=7){
    const y=66+(x%11);
    line('517754',x,y,x-2,y-3,x,y-2,x+2,y-4);
    pixel(x-2,y-4,x%3?'ffdb56':'ff9261'); pixel(x-1,y-4,'fffcde');
  }
  for(let x=51;x<155;x+=26){
    box('733d3b',x-1,60,x+1,62); box('a6a3a2',x-1,60,x,61); pixel(x-1,60,'fffcd2');
  }
  for(const [x,y] of [[54,82],[76,110],[101,95],[111,111],[145,89],[160,109],[31,97],[93,86]]) {
    line('974936',x-3,y+2,x+1,y-1,x+8,y-1);
    line('ffd969',x-3,y+1,x+1,y-2,x+7,y-2);
    line('e8933c',x,y,x+6,y+2); pixel(x+1,y-2,white);
  }
  // A thin stream winds under the castle. Keep its lightest reflections
  // between the two silhouettes instead of tracing across the whole field.
  poly('77ad6e',95,53,111,53,101,56,128,58,140,61,114,61,83,58,82,56);
  poly('4e9895',96,53,106,53,96,56,120,58,132,60,110,61,87,58,85,56);
  poly('6cd1c7',99,53,105,53,92,56,112,58,125,60,113,60,88,57,88,56);
  line('ddfad5',98,54,101,54); line('ddfad5',90,56,97,56);
  line('97ebe1',99,58,107,58); line(white,110,59,115,59);
  for(const [x,y,r] of [[61,48,5],[67,50,4],[74,51,3],[113,49,5],[121,49,4],[139,46,7],[146,50,4]]){
    oval('34757d',x,y,r,r+1); oval('438976',x,y-1,r-1,r);
    oval('77b773',x-1,y-2,r-1,r-2);
    line('a8cf72',x-r+1,y-2,x-1,y-r,x+1,y-r);
  }
  for(const [x,y] of [[57,67],[88,73],[95,70],[111,75],[121,73],[147,68]]) {
    line('508e54',x-4,y-2,x,y+1,x+1,y-4,x+1,y,x+5,y-3);
    line('cae55c',x-5,y-3,x-3,y-1,x-2,y-4);
    line('fff0a1',x+1,y-4,x+2,y-4);
    pixel(x-3,y-3,'fc7759'); pixel(x+3,y-2,'ffd965');
  }
  // Light coming through the slats spills onto the threshold.
  for(const [x,y,n] of [[80,78,16],[90,79,14],[112,81,6],[96,88,5],[98,89,4],[89,98,4],[75,106,8]]){
    box('ffb555',x,y,x+n,y); box('ffe185',x+3,y,x+n-1,y);
  }
  // Plank walls, corner braces and two timber posts.
  for(const x of [0,150]) {
    box(shade,x,0,x+49,78);
    for(let i=x;i<x+49;i+=10) {
      box(wood,i,0,i+8,76); box('844036',i+1,9,i+6,76);
      box(red,i+1,12,i+2,67);
      for(let j=0;j<12;j++) {
        const u=i+rand(8),v=12+rand(50);
        box(j%3?wood:red,u,v,u,v+rand(11));
      }
    }
    box(shade,x,46,x+49,54); box('a55739',x,47,x+49,51); box(oak,x,47,x+49,47);
    box('682e32',x,52,x+49,53);
  }
  for(const [x,sign] of [[43,1],[156,-1]]) {
    poly(shade,x,30,x,16,x+21*sign,0,x+36*sign,0);
    line(red,x,23,x+27*sign,0); line(oak,x,25,x+29*sign,0);
    box(shade,x-6,0,x+6,81); box('a95337',x-4,0,x+4,79);
    box(oak,x+4*sign,0,x+4*sign,79); box(sun,x+5*sign,12,x+5*sign,79);
    for(let j=0;j<16;j++) {
      const u=x+rand(7)-3,v=14+rand(48);
      line('853c36',u,v,u,v+rand(13));
    }
    for(const y of [10,65]) {
      box(shade,x-7,y,x+7,y+5); box('7c4240',x-6,y+1,x+6,y+3);
      box(oak,x-5,y+1,x+5,y+1); pixel(x,y+2,sun); pixel(x,y+3,shade);
    }
  }
  box(shade,0,0,199,10); box('7c3d37',0,1,199,7); box(red,0,5,199,7);
  box(oak,0,7,199,7);
  for(let n=0;n<45;n++) {
    const x=rand(200),y=rand(5);
    box(n%2 ? wood:red,x,y,x+rand(18),y);
  }
  // A string of little pennants under the crossbeam.
  for(let x=48;x<=152;x++) {
    const y=7+Math.round(6*Math.sin((x-48)*Math.PI/104));
    pixel(x,y,shade);
    if((x-55)%13===0) {
      const k=Math.floor((x-55)/13)%3;
      poly(['ac3753','16737a','df8934'][k],x-4,y+1,x+4,y+1,x,y+9);
      poly(['ee6053','43c1aa','ffce54'][k],x-4,y+1,x,y+1,x,y+7);
      pixel(x,y+3,white);
    }
  }
  // A turquoise stable sign with a hand-carved feather and two brass studs.
  for(const x of [43,156]){
    for(const y of [12,67]){
      box('4d2632',x-6,y+1,x+6,y+2);
      for(const d of [-4,4]){
        box('d18446',x+d-1,y,x+d+1,y+1);
        pixel(x+d-1,y,'ffdb81');pixel(x+d,y+1,'8d4832');
      }
    }
    line('f6b450',x-2,5,x,3,x+2,5,x,7,x-2,5);
  }
  for(const d of [-1,1]){
    const u=99+d*8;
    poly('542737',u,3,u+d*12,3,u+d*9,6,u+d*12,9,u,9);
    poly('bf4a47',u,4,u+d*10,4,u+d*7,6,u+d*9,8,u,8);
    line('fb9057',u,4,u+d*8,4); pixel(u+d*5,6,'ffe68c');
  }
  for(const [c,r] of [[ink,10],['b3512b',9],['ffc14f',8],['63383b',7],['194953',6]]) {
    poly(c,99-r,Math.floor(7-r*.5),99,Math.floor(7-r*.75),99+r,Math.floor(7-r*.5),99+r-1,11,
      99,8+r,99-r+1,11);
  }
  line('ffeb99',91,4,98,1,101,1,107,4);
  line('45746c',94,6,99,4,103,5);
  poly('f59b38',96,11,97,6,101,4,104,4,103,7,101,8,101,9,98,10);
  line('ffe274',96,11,98,6,101,5,103,5);
  line('fff3ba',95,12,101,6);pixel(98,10,'fff3ba');
  pixel(104,10,'ffcd65');pixel(93,7,'ffcd65');
  line('faae48',97,14,99,15,101,14); pixel(99,17,'fff3ba');
  // A pair of glowing carriage lamps, ivy, and a rack of hay.
  for(const x of [21,178]) {
    for(let y=5;y<20;y+=3) {
      box(ink,x-1,y,x+1,y+2); pixel(x,y,sun); pixel(x+1,y+1,oak);
    }
    for(let j=-15;j<=15;j++) for(let i=-15;i<=15;i++) {
      const d=i*i+j*j;
      if(d<180) pixel(x+i,28+j,d<105?'cd6136':d<140?'b34d34':'974333');
      if(d>=180 && d<220 && (i+j)%2) pixel(x+i,28+j,'a24833');
    }
    poly(shade,x,16,x+8,23,x+7,25,x+5,35,x,39,x-5,35,x-7,25,x-8,23);
    poly(oak,x,17,x+5,22,x-5,22); box('ef9238',x-5,24,x+5,32);
    box(honey,x-4,24,x+4,32); box(white,x-2,24,x+2,32);
    for(const a of [-3,3]) box('bf5a34',x+a,24,x+a,32);
    line(sun,x-5,34,x+5,34); pixel(x,36,sun); pixel(x,38,honey);
    for (let i=0;i<12;i++) pixel(x+rand(24)-12,18+rand(24),i%2?honey:oak);
  }
  for (const [ox,s] of [[0,1],[199,-1]]) {
    for(let i=0;i<45;i++) {
      const x=ox+s*rand(42), y=rand(11)+Math.floor(12*Math.cos((x-ox)/9));
      oval('25353b',x,y,4,3); oval('37634b',x,y-1,3,2);
      line('76a34f',x-2,y,x,y-2,x+2,y-2); pixel(x,y-2,'b4ca56');
    }
    for(let i=0;i<10;i++) {
      const x=ox+s*(6+rand(4)),y=15+i*3;
      line('324a3a',x,y-5,x,y+3); oval('3c743a',x+(i%2?2:-2),y,3,2);
      line('83b64e',x,y,x+(i%2?3:-3),y-2);
    }
  }
  for (const [x,y] of [[3,58],[12,72],[163,61],[176,73]]) {
    box(shade,x-1,y-1,x+34,y+14); box('ba672a',x,y,x+33,y+12); box('f4aa39',x,y,x+33,y+3);
    for(let i=0;i<74;i++) {
      const u=x+rand(32),v=y+rand(14)-1;
      line(v<y+4?honey:i%2?'e89437':'93422d',u,v,u+rand(5)-1,v+rand(3)-1);
    }
    for (const u of [x+7,x+25]) {
      box('763232',u,y-1,u+2,y+13); box('c56b32',u+1,y,u+1,y+12);
    }
  }
  // Small roses on the climbing vines catch the lantern light.
  for(const corner of [0,199]) {
    for(const [u,y] of [[3,13],[8,9],[14,5],[25,3],[33,4],[7,34]]) {
      const x=Math.abs(corner-u);
      oval('243f42',x,y+2,4,2.5);
      line('59934b',x-4,y+1,x-2,y+3,x+2,y+2,x+4,y);
      line('a3c955',x-4,y,x-2,y+1); pixel(x+3,y,'a3c955');
      oval('952c49',x,y,2.6,2.7); oval('ee5458',x,y-1,2.1,1.8);
      line('ffaf82',x-2,y-1,x-1,y-2,x+1,y-2,x+2,y-1);
      pixel(x,y,'ffdc9f'); pixel(x+1,y+1,'d13d55');
    }
  }
  // A fork leans against the bales. On the other side, a water pail.
  for(let i=0;i<5;i++) line([ink,oak,sun,red,wood][i],10+i,40,23+i,84);
  poly(ink,16,79,20,75,29,73,33,74,34,80,19,84);
  line('8290a3',17,79,22,76,30,74,32,75,31,77,19,80);
  for(let i=0;i<4;i++) {
    const x=17+i*5, y=79-i;
    for(let j=0;j<4;j++) line([ink,'a7b1b3','626182',ink][j],x+j,y,x+j+2,y+11,x+j+2,y+15);
    line('f6e2c1',x+1,y+1,x+2,y+5);
  }
  for(let n=0;n<3;n++) {
    const c=[ink,'92a0b3',ink][n];
    line(c,166+n,78,166+n,69,172+n,62,184,62,190-n,68,190-n,78);
  }
  poly(ink,164,77,192,77,190,94,185,96,171,96,166,94);
  poly('743437',165,77,191,77,189,93,185,95,172,95,167,93);
  for(let i=0;i<5;i++) {
    const x=166+i*5;
    box(i<2?'c77140':'a54f37',x,80,x+3,93); box(i<2?sun:oak,x,80,x,93);
  }
  oval(ink,178,77,14,4); oval('c57840',178,77,13,3); oval('396880',178,77,12,2);
  line('90d6bd',169,77,174,76,181,76); box(white,178,77,181,77);
  for(const y of [82,89]) {
    box('3d2b41',166,y,190,y+3); box('746079',167,y+1,189,y+2); box('b7a2a3',168,y+1,177,y+1);
    pixel(172,y+1,white);
  }
  // Reflected wood and a glimmer of sky in the water.
  line('20415a',167,77,172,76,181,75,188,76);
  line('54aeba',169,78,173,77,182,77,186,78);
  line('c3fbec',170,77,174,77); line('ffefa1',180,76,185,76);
  line('ffeaa3',167,75,171,74,178,74);
  for(const x of [21,178]){
    line('ffcb66',x-6,22,x,17,x+5,22);
    line('ff8b38',x-2,20,x,18,x+2,20);
    line('ffdb83',x-5,23,x+5,23);
    line('9b442e',x-3,33,x+3,33);
    line('ffd868',x-4,34,x+3,34);
    line('692434',x-3,36,x,39,x+3,36);
    pixel(x,37,'ffcf55');pixel(x,39,white);
  }
  // Foreground leaves and daisies framing the floor.
  for(const ox of [0,199]) {
    for(let i=0;i<80;i++) {
      const x=Math.abs(ox-rand(43)),y=119-rand(31)+Math.floor(Math.abs(x-ox)*.65);
      const dx=rand(9)-4;
      poly('1e3940',x,y,x-4,y+4,x+dx,y+10,x+3,y+4);
      poly('2c6e55',x,y-2,x-3,y+3,x+dx,y+8,x+2,y+2);
      line('75af4e',x-2,y+2,x,y-2,x+1,y); pixel(x,y-2,'bad44e');
    }
    for(const [a,y,k] of [[7,94,0],[3,104,1],[16,103,0],[28,111,1],[11,110,0],[35,115,0]]) {
      const x=Math.abs(ox-a), c=k?'ff7464':white;
      for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) oval(c,x+dx,y+dy,1.3,1.3);
      oval('d06a32',x,y,1.6,1.6); box(honey,x-1,y-1,x,y);
    }
  }
  return art;
}

function basket() {
  const art=canvas(37,24);
  const { poly, line, box, pixel, oval }=art;
  // Greens, fresh carrots and a woven willow basket.
  oval(ink,15,12,14,4);
  for(const [x,y,s] of [[9,13,-1],[13,11,1],[15,12,-1],[29,8,1],[27,9,-1]]) {
    poly('234135',x,y,x-5*s,y-6,x-4*s,y-9,x,y-8,x+s*3,y-10,x+s*4,y-7);
    poly('5e9d35',x,y-1,x-4*s,y-6,x-3*s,y-8,x,y-6,x+2*s,y-8,x+2*s,y-5);
    line('bfe940',x,y-1,x-2*s,y-6);
  }
  for(const [x,y] of [[17,10],[20,13]]) {
    poly(ink,x,y+6,x+5,y-6,x+9,y-5,x+10,y-2,x+4,y+4);
    poly('c73c23',x+1,y+5,x+5,y-5,x+8,y-4,x+9,y-2,x+4,y+3);
    poly('fd751e',x+2,y+3,x+5,y-5,x+7,y-4,x+7,y-2);
    line('ffc549',x+4,y-2,x+5,y-4,x+7,y-3);
    pixel(x+5,y,'96341d');
  }
  poly(ink,0,11,30,11,30,14,26,22,24,23,5,23,3,22,0,14);
  poly('903f2e',1,12,29,12,25,21,5,21);
  for(let j=0;j<3;j++) for(let i=0;i<5;i++) {
    const x=3+i*4+j%2*2,y=15+j*2;
    box('d58133',x,y,x+2,y+1); box('fcc96c',x,y,x+2,y);
  }
  box('d57736',1,12,29,13); box('ffe18b',2,12,27,12);
  for (let x=3;x<29;x+=4) line('99492f',x,12,x+1,13);
  line('733031',6,21,23,21); line('eca247',7,20,22,20);
  poly('653039',10,15,12,13,15,14,18,13,20,15,19,18,15,21,11,18);
  poly('ffd462',11,15,13,14,15,15,17,14,19,15,18,18,15,20,12,18);
  poly('b92c48',12,16,13,15,15,16,17,15,18,16,15,19);
  line('fa6460',13,16,15,17,17,16); pixel(13,16,white);
  for(const x of [4,26]) {
    oval(ink,x,15,4,4); oval('a45835',x,15,3,3);
    oval('eea65d',x,14,3,2); box('ffca81',x-1,13,x+1,13);
    pixel(x,16,'cc7944'); pixel(x+2,16,'cc7944');
  }
  return art;
}

function heart() {
  const art=canvas(13,12);
  art.poly(ink,0,2,2,0,4,0,6,2,8,0,10,0,12,2,12,5,6,11,0,5);
  art.poly('c72646',1,2,2,1,4,1,6,3,8,1,10,1,11,2,11,5,6,10,1,5);
  art.poly('ff5763',1,2,2,1,4,1,6,3,8,1,10,1,11,2,10,5,6,8,1,5);
  art.line('ffb3a6',2,4,2,3,3,2,4,2); art.pixel(3,3,white);
  return art;
}

const hall = stable(), food = basket();
save('heart',heart());
save('stall', hall);
save('basket', food);

// Plumage from deepest shadow to sunlit tip, in game color order.
const plumage = [
  ['bc5633','ef9235','ffcf38','ffe969','fff9b4'],
  ['292238','37314d','4a476a','716a8a','a59bba'],
  ['33378a','3863bf','499ae5','74d5f5','cbf7ff'],
  ['8d2749','ca3938','ed5650','ff7f60','ffb58b'],
  ['195355','268764','49b86c','84d962','dbf697'],
];

// Draw each age separately. In the stable, feet stay on the same baseline.
// The crown, neck and raised outer tail feathers follow the supplied FFXI references.
const W=84, H=102;
function nest(egg, frame) {
  const art=canvas(W,H);
  const { box, oval, line, pixel }=art;
  const rand=dice(792);
  oval(ink,42,90,29,9); oval('dc8134',42,90,28,8); oval('8e3d27',42,89,24,6);
  for(const front of [false,true]) {
    for(let i=0;i<100;i++) {
      const x=18+rand(48), a=Math.round(((x-42)/10)**2);
      const y=(front?96-a:82+a)+rand(5)-3;
      line(['f6a639','fedd71','b65521','d77932'][i%4],x-3,y,x+3,y+rand(5)-2);
    }
    if(!front && egg) {
      const cx=42+[0,1,-1,1][frame], cy=71+(frame===3?-1:0);
      for(const [c,d] of [[ink,0],['cc7146',1],['ffc67b',2],['fff1bd',3]]) {
        oval(c,42-Math.floor(d/2),80-Math.floor(d/2),14-d,14-d);
        oval(c,cx-Math.floor(d/2),cy+3,12.5-d,15-d);
      }
      oval(white,cx-4,cy-1,4,6);
      for(const [x,y,r] of [[35,71,2],[47,64,2],[50,68,1],[32,80,2],[36,84,1],[48,84,3],[51,78,1.5]]) {
        const u=y<74?cx-42+x:x;
        oval('b35638',u,y,r,r); oval('f09231',u,y-1,r-.2,r-.4);
      }
      oval('ffffff',cx-6,cy-5,1.5,2.2); pixel(cx-8,cy-2,'ffffff');
      line('f5c371',34,86,38,90,43,91,48,90,52,86);
      line('ffd981',37,87,42,89,48,87);
      line('ffffff',cx-9,cy-5,cx-6,cy-10,cx-2,cy-12);
      pixel(46,71,'ffd376');pixel(47,70,'ffcf73');pixel(38,85,'ffcc72');
    }
    if(!front) oval('a04629',42,95,17,2);
  }
  // A woven front lip anchors the egg in the straw, with clover at each end.
  for (const [x,y] of [[17,91],[24,94],[33,96],[44,97],[55,95],[62,92]]) {
    line('72302b',x-2,y+1,x+5,y+3,x+10,y+1);
    line('de772a',x-3,y,x+5,y+2,x+10,y);
    line('ffdf72',x-1,y,x+4,y+1,x+8,y-1);
  }
  for(const x of [22,62]){
    const s=x<42?1:-1;
    line('316049',x-4*s,89,x,92,x+4*s,89);
    oval('3a7050',x-2*s,89,3,1.8); oval('5eaa47',x+2*s,88,1.8,2.5);
    line('bfdf5d',x-4*s,88,x-2*s,88,x,90,x+2*s,87);
    oval('c15736',x,91,2.4,1.8); oval('fff3ba',x,90,2.1,1.6); pixel(x,90,'fcb644');
  }
  return art;
}

function eye(art, x, y, frame) {
  const { oval, box, pixel, line }=art;
  if(frame===2 || frame===3) {
    const dy=frame===2?2:-2;
    line(ink,x-4,y,x-1,y+dy,x+1,y+dy,x+4,y-1);
    line(ink,x-3,y+1,x-1,y+dy+1,x+1,y+dy+1,x+3,y);
    return;
  }
  oval('793631',x,y+.5,4.6,5); oval(ink,x,y,4,4.7);
  oval('88402e',x,y+1,3,3); oval('28172b',x-.5,y-.4,2.8,3.1);
  line('e87c3f',x-2,y+2,x-1,y+3,x+1,y+3,x+2,y+2);
  pixel(x+2,y+1,'ffd990'); pixel(x+3,y-1,'7b4853');
  box('ffffff',x-2,y-3,x-1,y-1); pixel(x-3,y-1,white); pixel(x+1,y+2,white);
  line(ink,x-4,y-1,x-2,y-4,x+1,y-4,x+5,y-2);
}

// Move the drawing tools with an anatomical joint. Draw the same feather
// shapes in each pose without stretching the finished sprite.
function joint(art, x, y, dx, dy, angle=0) {
  const sn=Math.sin(angle), cs=Math.cos(angle);
  function point(a,b) {
    return [Math.round(x+dx+(a-x)*cs-(b-y)*sn),Math.round(y+dy+(a-x)*sn+(b-y)*cs)];
  }
  function points(p) {
    const r=[];
    for(let i=0;i<p.length;i+=2) r.push(...point(p[i],p[i+1]));
    return r;
  }
  return {
    pixel: (a,b,c)=>art.pixel(...point(a,b),c),
    oval: (c,a,b,w,h)=>art.oval(c,...point(a,b),w,h),
    box: (c,a,b,r,v)=>art.poly(c,...points([a,b,r,b,r,v,a,v])),
    poly: (c,...p)=>art.poly(c,...points(p)),
    line: (c,...p)=>art.line(c,...points(p)),
  };
}

// Stance moves with the ground. Only the returning foot lifts off the trail.
function stride(step,near){
  const i=(step+(near?0:4))%8;
  return { reach:[-1,-.5,0,.5,1,.65,0,-.65][i], lift:[0,0,0,0,0,4,7,4][i] };
}
function chick(color, frame, dip=0, step=-1) {
  const art=canvas(W,H);
  let { poly, line, pixel, oval }=art;
  const [deep,shadow,base,mid,light]=plumage[0];
  const cream='fff1bf', bob=[0,1,0,-1][frame];
  // Short orange shanks with two round, cream-tipped toes.
  for(const hip of [38,48]) {
    const {reach,lift}=stride(step,hip===48);
    const x=step<0?hip:43+Math.round(6*reach);
    const y=(hip===38?94:96)-(step<0?0:Math.round(lift*.58));
    poly(ink,hip-1,85,hip+3,86,x+1,y,x,y+3,x-5,y+4,x-5,y+2,x-10,y+2,x-9,y-1,x-3,y-2);
    poly('c45127',hip,86,hip+2,87,x,y,x-2,y+2,x-4,y+2,x-4,y,x-8,y,x-2,y-1);
    line('ff9440',hip,88,x-1,y-1,x-6,y-1); line('ffb750',x-1,y,x-3,y+1);
    oval('ffc174',x-7.5,y,2,1.3); oval('ffc174',x-4,y+2,1.6,1.4);
    line(cream,x-9,y+1,x-8,y,x-6,y); line(cream,x-5,y+3,x-4,y+2,x-3,y+2);
    line('95482b',x-5,y+1,x-3,y,x-2,y);
    line('ffcc57',x-1,y-2,x,y-3); pixel(x-7,y,white); pixel(x-4,y+2,white);
  }
  // Narrow neck and rounded, pear-shaped down. No crown until adolescence.
  poly(ink,34,61,45,61,45,68,54,73,56,77,56,86,53,90,49,91,35,87,30,84,29,79,27,76,30,72,35,69);
  poly(deep,35,62,44,62,44,68,53,74,55,77,55,86,52,89,49,90,35,86,31,83,30,78,28,76,31,73,36,69);
  poly(shadow,36,62,43,62,43,68,52,74,54,77,54,86,51,88,35,86,31,82,29,76,36,70);
  poly(base,36,64,42,64,42,69,51,75,53,83,50,88,35,85,31,81,29,76,36,69);
  poly(mid,36,65,40,65,40,69,46,75,44,83,37,85,32,82,30,75,36,70);
  poly(light,37,68,38,71,34,76,36,82,32,79,31,75);
  line(cream,31,75,35,72,33,76);
  line(base,35,79,38,81,38,79,40,80);
  line(shadow,39,85,43,87,47,87); line(mid,38,84,42,85);
  line(light,35,70,37,72,38,70,40,72); line('fff9d6',31,76,32,78);
  const y=76+bob+(step>=0?[0,-1,-2,-1][step%4]:0);
  poly(shadow,43,y-5,51,y-3,55,y+1,55,y+8,51,y+7,50,y+8,43,y+4);
  poly(base,43,y-5,50,y-3,54,y+1,54,y+6,50,y+4,50,y+6,43,y+3);
  poly(deep,43,y+2,49,y+3,54,y+4,55,y+8,52,y+7,50,y+9,47,y+6,46,y+7);
  poly(shadow,42,y,49,y,54,y+3,54,y+6,50,y+4,50,y+7,47,y+4,46,y+5);
  poly(base,42,y,48,y-3,53,y+2,53,y+4,49,y+2,49,y+5,46,y+2,45,y+4);
  oval(mid,46,y-1,4.6,4); line(light,42,y-3,45,y-5,47,y-4);
  line(light,44,y,46,y+1,46,y-1,49,y+1); pixel(51,y+2,mid);

  // A pearl rim along the down and three little wing coverts.
  line('fff3b0',32,78,34,81,34,79,37,82);
  line('e77931',46,y+4,49,y+6,49,y+4,53,y+6);
  line(light,45,y-2,47,y-1,48,y-2,51,y);
  line(mid,48,y+2,50,y+2,52,y+4);
  // Soft down along the neck and the rim of the wing.
  line(shadow,36,66,41,67,43,66,43,69);
  line(light,36,69,34,72,37,71,36,74,39,72);
  line('fffcca',32,74,31,77,33,79);
  line('ffc343',42,y+1,43,y+4,45,y+6,47,y+5);
  line(shadow,43,y+3,46,y+6,47,y+5,50,y+8);
  line(light,46,y-4,49,y-3,52,y);
  // Two small feathers project behind a smooth domed head.
  const t=57+bob;
  const head=joint(art,38,t,-9*dip,6*dip,-.38*dip);
  ({ poly,line,pixel,oval }=head);
  poly(ink,46,t-2,53,t-5,53,t-2,51,t,55,t-1,55,t+1,52,t+3,46,t+2);
  poly(color[1],48,t-2,52,t-4,52,t-2,49,t);
  line(color[3],49,t-2,52,t-4);
  poly(shadow,47,t,50,t+1,54,t,53,t+2,49,t+2);
  line(mid,49,t+1,52,t+1,54,t);
  oval(ink,38,t-1,12.5,9.3);
  oval(shadow,38,t-1,11.5,8.3);
  oval(base,37,t-2,10.5,7.3);
  oval(mid,36,t-3,9.3,6); oval(light,35,t-6,6.1,2.9);
  // The short golden hook follows the slope of the forehead.
  poly(ink,26,t-3,31,t+1,35,t+5,29,t+5,26,t+5,25,t+3);
  poly(shadow,27,t-5,34,t,37,t+5,29,t+4,27,t+5,26,t+2);
  poly(base,28,t-6,34,t-6,37,t+4,30,t+3,27,t+4,26,t+1);
  poly(mid,29,t-6,34,t-6,34,t+1,27,t+2,27,t-1);
  line(light,28,t-3,30,t-6,36,t-8);
  line('ffe4a0',31,t+3,36,t+5,42,t+5);
  poly(ink,25,t,23,t+3,23,t+7,27,t+5,31,t+5,32,t+3);
  if(dip>.7 && frame===0) {
    poly(ink,24,t+7,29,t+8,34,t+4,33,t+8,27,t+10);
    line('fc8270',26,t+8,30,t+8,32,t+6);
  }
  pixel(25,t+5,shadow);
  poly('bb5827',26,t-1,24,t+3,24,t+6,27,t+4,31,t+4,32,t+2);
  poly('ff9627',27,t-2,24,t+3,24,t+4,27,t+3,31,t+3,31,t);
  line('ffdb55',25,t+2,28,t-1,30,t-1);
  line('d86c2f',29,t+3,31,t+3);
  pixel(30,t,'df752b'); pixel(26,t+1,white);
  line('fff7c9',33,t-4,35,t-6,39,t-6);
  line('ffeda8',28,t-5,31,t-8,36,t-9);
  line('fffde3',30,t-6,33,t-8,35,t-8);
  line('e88934',46,t+2,47,t,48,t-1);
  line('ffe493',32,t+4,35,t+5,41,t+5,44,t+3);
  pixel(28,t+1,'fff5ad'); pixel(43,t-4,'fff6ab');
  // A chick has a smooth dome above a short, rounded bill.
  line(ink,26,t-2,24,t,23,t+3);
  line(shadow,27,t-3,25,t,24,t+3);
  line('ffcc47',27,t-2,25,t+1,25,t+3);
  line(cream,27,t-2,29,t-4);
  line('ffb33e',44,t-2,45,t+1,44,t+3);
  line(light,33,t,34,t-4,38,t-6,42,t-5);
  line(cream,32,t+2,34,t+4,37,t+5);
  eye(head,38,t,frame);
  if(frame<2) {
    line('d58841',37,t+3,39,t+3,40,t+2);
    pixel(40,t+1,white); pixel(37,t-2,'ffffff');
  }
  oval('ff9369',44,t+4,3.2,1.8); line('ffc490',42,t+4,43,t+3,45,t+3); pixel(43,t+3,cream);
  return outline(art);
}

function juvenileLeg(art,x,y,d=0,up=0) {
  const { poly, line, oval, pixel }=art;
  const dark='8b3732', orange='da5f32', lit='ff9b46';
  poly(ink,x-4,y,x+d,y-21+up,x+9+d,y-21+up,x+3,y-2,x+7,y+2,x+5,y+6,x-3,y+6);
  poly(dark,x-3,y,x+1+d,y-20+up,x+8+d,y-20+up,x+2,y-1,x+6,y+3,x+4,y+5,x-2,y+4);
  poly(orange,x-2,y,x+1+d,y-19+up,x+5+d,y-19+up,x+1,y+1);
  line(lit,x-2,y,x+1+d,y-15+up);
  for(let i=3;i<18-up;i+=4) {
    const u=x+Math.round(i*(5+d)/(20-up));
    line(dark,u-2,y-i,u+2,y-i+1); line(lit,u-2,y-i+1,u,y-i+2);
  }
  // Short back toe and two big spread toes at the front, each with a blunt claw.
  for(const [dx,dy] of [[6,3],[-13,12],[-2,15]]) {
    const u=x+dx, v=y+dy;
    poly(ink,x-3,y-1,x+2,y-2,x+4,y+3,u+2,v,u-2,v+1,u-2,v-3);
    poly(dark,x-2,y-1,x+2,y-1,x+3,y+3,u+1,v-1,u-1,v,u-1,v-3);
    poly(orange,x-2,y,x+1,y,u+1,v-3,u-1,v-2);
    line(lit,x-1,y+1,u,v-3);
    if(dx<0) {
      const a=x+Math.round(dx*.6),b=y+Math.round(dy*.6);
      oval(dark,a,b,3.2,3.1); oval(orange,a,b-1,2.8,2.5);
      line(lit,a-2,b-1,a,b-2,a+1,b-2);
      line(dark,a-2,b+2,a,b+1,a+2,b+1);
    }
    oval(ink,u,v-1,3,3.3);
    oval('d98848',u,v-1,2.1,2.2);
    if(dx<0) {
      poly('ffe28c',u-2,v+1,u-1,v-3,u+1,v-2,u+1,v,u-1,v+1);
      line(white,u-2,v+1,u-1,v-1,u,v-2); pixel(u,v,white);
    } else line('ffdd88',u,v-2,u+1,v-1,u+1,v);
  }
  oval(dark,x,y,3.7,3.3); oval(orange,x-1,y,2.7,2.4); line(lit,x-3,y,x-1,y-2);
}

function adolescent(color, frame, dip=0, step=-1) {
  const art=canvas(W,H);
  let { poly, line, oval, pixel }=art;
  const [deep,shadow,base,mid,light]=plumage[0];
  const [dark,dim,tint,bright,tip]=color;
  const bob=[0,1,0,-2][frame], t=32+bob;
  // Seen three quarters from the front. The first colored plumes rise behind the shoulder.
  for(const [x,y] of [[49,28],[56,29],[61,33],[64,38]]) {
    const v=y+bob;
    poly(ink,44,47,x-4,v+3,x,v,x+2,v+2,x+1,v+6,50,48);
    poly(dark,45,46,x-3,v+3,x,v+1,x+1,v+2,x,v+6,50,47);
    poly(tint,45,46,x-3,v+3,x,v+1,x,v+4,49,46);
    line(bright,47,44,x-1,v+3); line(tip,x-3,v+4,x,v+1);
  }
  for(const x of [29,56]) {
    const {reach,lift}=stride(step,x===56);
    const foot=step<0?x:42+Math.round(12*reach);
    const up=step<0?0:lift;
    const hock=step<0?x:Math.round(.42*x+.58*foot);
    juvenileLeg(art,foot,(x===29?83:80)-up,hock-foot,up);
  }
  // A broad, fluffy breast and two shaggy thighs.
  oval(ink,44,54,19,16);
  oval(deep,44,54,18,15);
  oval(shadow,43,53,17,15);
  oval(base,41,52,16,14);
  oval(mid,39,51,13,12);
  poly(ink,26,56,47,51,61,50,63,67,58,65,55,69,52,65,49,67,47,62,42,69,38,68,35,72,32,69,28,70,30,65);
  poly(deep,27,56,47,52,60,51,62,65,58,63,55,67,52,63,50,65,47,60,41,68,38,66,35,70,32,67,30,69,31,64);
  poly(shadow,27,55,47,52,59,51,60,63,57,61,55,65,52,61,49,63,47,59,41,65,38,63,34,67,32,64,31,66,31,61);
  poly(base,28,53,44,50,58,53,56,61,49,58,46,60,40,64,38,61,35,65,33,61,31,62);
  oval(mid,37,54,9,8); oval(light,35,52,5,6);
  line('fff9d6',33,51,33,55,35,57);
  line(base,34,57,37,60,40,58); line(mid,38,62,40,61,41,62);
  line(base,41,55,43,58,45,55); line(light,38,56,40,57,41,55);
  poly(shadow,31,62,35,64,39,62,44,63,41,67,39,65,35,68);
  line(mid,31,60,34,63,34,61,37,63,38,61,40,63,43,61);
  line('ffed9b',33,58,35,60,35,58);
  poly(base,31,38,43,33,46,41,52,45,41,51,33,49);
  poly(mid,32,43,42,37,46,44,37,51,32,49);
  poly(shadow,31,40,43,37,46,43,43,42,44,46,41,44,39,49,36,46,33,48);
  poly(base,31,40,41,38,44,42,41,41,42,45,39,43,38,47,36,44,34,46);
  poly(mid,31,40,40,37,42,41,39,40,39,44,37,43,36,45,34,42);
  line(light,31,41,34,43,34,41,37,42,38,40);
  // A second row of light, downy breast feathers.
  line('fff5be',29,54,31,57,32,55,34,57);
  line(shadow,36,62,39,63,39,61,42,62);
  line(mid,37,59,40,61,42,58,45,60);
  // Short wings with the new feathers coming through the yellow down.
  const w=48+bob+(step>=0?[0,-1,-2,-1][step%4]:0);
  poly(ink,33,w-6,27,w-4,23,w+1,23,w+8,26,w+12,26,w+7,29,w+9,31,w+1);
  poly(dark,32,w-5,27,w-3,24,w+1,24,w+7,25,w+9,26,w+5,28,w+7,31,w+1);
  poly(tint,31,w-4,27,w-3,24,w+2,25,w+5,27,w+3,28,w+5,30,w);
  poly(base,32,w-6,27,w-3,25,w+2,28,w,29,w+2);
  line(mid,26,w-1,29,w-4,32,w-5);
  line(bright,25,w+4,26,w+2); line(light,27,w-1,29,w-3);
  poly(ink,44,w-3,49,w-8,58,w-6,65,w-2,68,w+4,67,w+10,64,w+8,63,w+13,59,w+10,57,w+14,53,w+10,49,w+11,46,w+6);
  poly(dark,44,w-3,49,w-7,58,w-5,64,w-1,67,w+4,66,w+8,63,w+6,62,w+11,59,w+8,57,w+12,53,w+8,50,w+10,46,w+5);
  poly(dim,44,w-3,49,w-7,58,w-5,64,w-1,66,w+5,62,w+3,61,w+8,58,w+6,56,w+10,53,w+6,50,w+8,46,w+4);
  poly(tint,44,w-3,49,w-7,58,w-5,63,w-1,65,w+3,60,w+1,60,w+6,56,w+3,55,w+7,50,w+5,47,w+6,45,w+3);
  for(const [x,y] of [[49,w+4],[54,w+5],[59,w+3],[63,w+1]]) {
    line(dark,x-1,y,x+2,y+4,x+3,y+4);
    line(dim,x,y-2,x+3,y+2);
    line(bright,x-1,y-2,x+1,y+1);
  }
  poly(base,44,w-4,50,w-7,57,w-5,62,w-1,58,w-1,58,w+2,53,w,54,w+3,50,w+1,49,w+4,45,w+2);
  oval(mid,50,w-3,6,4); oval(light,49,w-5,4,1.6);
  line(shadow,46,w+2,49,w+4,50,w+2,54,w+3,53,w+1,58,w+2);
  line(mid,46,w,48,w+2,49,w,52,w+1,51,w-1,55,w);
  line(light,47,w-1,49,w,49,w-2,52,w-1);
  line(tip,52,w+1,55,w+3,56,w+2,58,w+4);
  line(bright,61,w+2,63,w+4,64,w+3,65,w+6);
  line(dim,50,w+7,54,w+9,54,w+7,57,w+9);
  line(light,34,45,33,49,35,47,38,50,37,47,41,48);
  line(base,31,59,34,61,35,60,37,62);
  // The round bib of down breaks into emerging breast feathers.
  line(shadow,31,55,32,59,35,61);
  line(mid,33,56,36,59,38,57,40,59,42,57);
  line(light,31,51,32,55,34,55,36,57,37,54,39,56);
  line('fffde2',32,51,34,49,36,49);
  line(tip,50,w+2,52,w+3,54,w+2,56,w+4);
  line(dim,55,w+6,58,w+9,59,w+6,62,w+9);
  const head=joint(art,33,t,-11*dip,17*dip,-.47*dip);
  ({ poly,line,pixel,oval }=head);
  // A low crest at the top. Keep a few fresh feathers colored along the cheek.
  poly(ink,26,t-6,27,t-11,30,t-10,32,t-15,35,t-15,37,t-12,40,t-14,43,t-11,44,t-7,49,t-8,47,t-2,50,t-2,48,t+4,44,t+5,42,t+9,36,t+6);
  poly(dark,27,t-6,28,t-10,30,t-8,33,t-14,35,t-14,37,t-10,40,t-13,42,t-10,43,t-6,48,t-7,45,t-1,49,t-1,47,t+3,43,t+4,42,t+7,36,t+5);
  poly(tint,28,t-6,30,t-7,33,t-14,35,t-13,36,t-9,40,t-12,42,t-6,47,t-6,43,t,48,t,45,t+2,42,t+3,41,t+6,36,t+4);
  line(tip,32,t-10,33,t-13,35,t-13); line(bright,37,t-8,40,t-11,41,t-9);
  line(bright,42,t-4,46,t-6); line(bright,43,t+1,46,t);
  oval(ink,33,t-1,11,10);
  oval(shadow,33,t-1,10,9); oval(base,32,t-2,9,8);
  oval(mid,31,t-4,8,6);
  poly(base,26,t-6,31,t-11,30,t-7,36,t-10,35,t-6,41,t-8,39,t-1,43,t-1,40,t+5,35,t+8,27,t+8);
  poly(mid,25,t-5,30,t-10,29,t-6,35,t-9,33,t-5,38,t-7,33,t,25,t+2);
  line(light,24,t-4,27,t-8,29,t-8); line(light,31,t-6,34,t-8);
  poly(light,28,t+3,36,t+3,41,t+3,37,t+7,32,t+8);
  line('fff2b2',28,t-6,30,t-8,29,t-5,33,t-7);
  line('ffdb76',31,t-3,34,t-5,33,t-3,36,t-4);
  line(bright,42,t-5,46,t-6,44,t-4);pixel(43,t-5,tip);
  line('edd281',35,t+6,39,t+5,42,t+3);
  line(tint,28,t-9,30,t-8,32,t-12,33,t-10);
  line(light,28,t-8,30,t-7,32,t-10);
  line(mid,34,t-8,37,t-11,39,t-9);
  line(shadow,33,t-4,37,t-6,42,t-6);
  line(light,35,t-5,39,t-7,42,t-7);
  line(bright,43,t+2,46,t+1);
  eye(head,38,t-1,frame);
  if(frame<2) {
    line('d4843b',37,t+2,39,t+2,40,t+1);
    pixel(40,t,white); pixel(37,t-3,'ffffff');
    line('774038',35,t-5,38,t-6,41,t-5);
  }
  oval('ff976b',41,t+5,2.8,1.1); pixel(40,t+5,'ffc392');
  line(light,33,t-6,36,t-8,38,t-8); line(mid,43,t-4,45,t-5);
  pixel(41,t+4,light);
  // The upper bill slopes toward the viewer with a little smile at the corner.
  const gap=dip>.7 && frame===0?4:frame===3?2:0;
  poly(ink,23,t+1,34,t+5,38,t+4,34,t+7,29,t+10+gap,26,t+10+gap,23,t+6);
  poly('a54230',24,t+2,35,t+5,29,t+9+gap,26,t+9+gap,24,t+6);
  line('ff8470',26,t+7+gap,28,t+8+gap,31,t+7+gap);
  poly('913c2c',22,t,25,t-4,30,t-4,32,t+3,36,t+4,31,t+6,28,t+8,25,t+7,22,t+4);
  poly('e06e29',23,t,25,t-4,30,t-4,31,t+3,34,t+4,30,t+5,28,t+7,25,t+6,23,t+4);
  poly('ffae37',23,t,26,t-4,30,t-3,31,t+2,28,t+5,25,t+4);
  line('ffdf6e',24,t+1,26,t-3,29,t-3); pixel(25,t,white);
  line('a54230',29,t-1,30,t);
  line('ffdb6c',25,t+2,27,t+3,29,t+2);
  line('fff4bc',25,t-1,27,t-3);
  line(ink,27,t+8,30,t+6,35,t+5,37,t+4);
  line('ff9981',28,t+9,30,t+8,33,t+7);
  return outline(art);
}

// Draw an outer keyline where overlapping plumes or cheeks crossed a contour.
function outline(art) {
  for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++) {
    const at=4*(y*W+x), c=art.data.readUInt32BE(at);
    if(!c || c===colors.get(ink)) continue;
    for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      if(!art.data[at+4*(j*W+i)+3]) art.pixel(x+i,y+j,ink);
    }
  }
  return art;
}

// Long back toe and three weight-bearing toes. Adult scales darken to charcoal.
function leg(art, x, y, dx=8, height=22, large=false) {
  const { poly, line, pixel }=art;
  const [dark,base,shine]=['4b323b','785049','bc8060'];
  poly(ink,x-4,y,x+dx-4,y-height,x+dx+4,y-height,x+3,y-2,x+7,y-4,x+9,y-1,x+7,y+2,x+1,y+3);
  poly(dark,x-3,y,x+dx-3,y-height,x+dx+3,y-height,x+2,y,x+7,y-3,x+8,y-1,x+6,y+1,x+1,y+2);
  poly(base,x-2,y,x+dx-3,y-height,x+dx,y-height,x,y);
  line(shine,x+dx-3,y-height,x-2,y-3);
  for(let i=4;i<height;i+=5) {
    const u=x+Math.round(i*dx/height);
    line(dark,u-2,y-i,u+2,y-i+1); line(shine,u-2,y-i+1,u,y-i+2);
  }
  for(const [tx,ty] of [[-18,5],[-13,9],[-4,10]]) {
    const u=x+tx, v=y+ty;
    poly(ink,x-3,y-3,x+2,y-1,x+2,y+3,u+6,v,u,v+1,u+2,v-3,u+5,v-4);
    poly(dark,x-3,y-2,x+1,y,x+1,y+2,u+6,v-1,u+4,v-2,u+6,v-3);
    line(base,x-2,y-1,u+5,v-3,u+5,v-2,x-1,y+1);
    line(shine,x-3,y-1,u+6,v-3);
    poly('d4a06a',u+4,v-3,u+5,v-1,u+1,v);
    line('fff2bc',u+1,v,u+3,v-2,u+4,v-2);
  }
  // The high side of each toe catches the stall light. Split the knuckles
  // from the pointed ivory claws, including the shorter rear spur.
  for (const [i,j] of [[-18,5],[-13,9],[-4,10]]) {
    const u=x+i,v=y+j;
    line('9d6850',u+2,v-3,u+4,v-4,u+5,v-3);
    line('d49a69',u+2,v-3,u+4,v-3);
    line('f5d594',u+1,v-1,u+3,v-3,u+4,v-2);
    line('fff4cd',u,v,u+2,v-2); pixel(u+3,v-1,'d1966b');
  }
  line('946151',x-3,y,x,y-1,x+2,y+1);
  line('c78a65',x-3,y-1,x-1,y-2);
  line('ab7858',x+5,y-2,x+7,y-2,x+8,y-1);
  pixel(x+7,y-2,'f4d89c');
  if(large) {
    for(const [j,k] of [[-18,5],[-13,9],[-4,10]]) {
      const a=x+j,b=y+k;
      poly(ink,a-4,b+2,a-2,b-2,a+3,b-6,a+6,b-5,a+7,b-2,a+3,b,a,b);
      poly('aa6949',a-3,b+1,a-1,b-2,a+3,b-5,a+5,b-4,a+5,b-2,a+1,b-1);
      poly('edb859',a-3,b+1,a,b-2,a+3,b-4,a+5,b-3,a+1,b-2);
      line('fff3bf',a-2,b,a,b-2,a+3,b-4,a+4,b-4);
      pixel(a+3,b-4,white);
    }
  }
}

function fan(art, color, frame) {
  const { poly, line }=art;
  const [deep,shadow,base,mid,light]=color;
  // Individually tapered tail plumes anchored in the rump. The feathers
  // rotate farther at their tips than at the base as the bird looks up.
  const shift = [0,1,0,-1][frame];
  for(const [a,b,c,d,w] of [[57,38,61,16,3],[59,37,70,13,3],[60,37,79,17,3],[61,38,80,25,3],[62,39,80,34,3]]) {
    const x=c+shift, y=d+shift;
    const angle=Math.atan2(y-b,x-a);
    const feather=(shade, inset)=>{
      const point=(n,off)=>[Math.round(a+(x-a)*n-Math.sin(angle)*off),Math.round(b+(y-b)*n+Math.cos(angle)*off)];
      const width=w-inset;
      poly(shade, ...point(.04+inset*.09,0), ...point(.47,-width+1), ...point(.76,-width),
        ...point(.94-inset*.06,-width*.65), ...point(1-inset*.055,0), ...point(.86,width*.83),
        ...point(.70,width), ...point(.40,width*.67));
    };
    feather(ink,0); feather(shadow,1);
    const mx=Math.round((a+x*2)/3),my=Math.round((b+y*2)/3);
    line(base,a,b,mx,my,x-1,y+1);
    line(mid,a,b-1,mx-1,my-1,x-1,y+1);
    line(light,mx-1,my-1,x-2,y+1);
    line(deep,a,b,Math.round((a+mx)/2),Math.round((b+my)/2));
  }
}

function wing(art,color,frame,step) {
  const { poly, oval, line }=art;
  const [deep,shadow,base,mid,light]=color;
  const tips=['844734','20192e','30326a','7e2a42','204342'][plumage.indexOf(color)];
  const x=48,y=39+[0,1,0,-1][frame]+(step>=0?[0,-1,-2,-1][step%4]:0);
  const w=22;
  poly(ink,x,y+7,x+4,y-5,x+w-5,y-2,x+w+4,y+5,x+w+6,y+11,x+w+4,y+12,
    x+w+6,y+17,x+w+2,y+16,x+w+1,y+21,x+w-4,y+18,x+w-4,y+22,x+w-12,y+18,x+1,y+9);
  poly(tips,x+1,y+7,x+5,y-4,x+w-5,y-1,x+w+3,y+6,x+w+5,y+10,x+w+2,y+10,
    x+w+4,y+15,x+w,y+14,x+w,y+19,x+w-5,y+15,x+w-5,y+20,x+w-11,y+17);
  poly(deep,x,y+6,x+4,y-4,x+w-6,y-2,x+w+3,y+7,x+w,y+7,x+w+3,y+12,
    x+w-2,y+9,x+w-1,y+16,x+w-8,y+12,x+w-6,y+18,x+w-12,y+15);
  for(let f=0;f<3;f++) {
    const u=x+w-14+f*5,v=y+9-f*3;
    poly(shadow,u-4,v-2,u+3,v-5,u+7,v+6,u+4,v+6,u,v+4);
    poly(base,u-4,v-2,u+2,v-5,u+5,v+4,u+3,v+3,u,v+1);
    line(mid,u,v-2,u+3,v+2);
  }
  line(deep,x+3,y+8,x+9,y+14,x+8,y+10,x+12,y+12,x+13,y+9,x+16,y+10);
  line(mid,x+6,y+10,x+9,y+11);
  oval(base,x+7,y+3,8.5,6.5); oval(mid,x+6,y+1,6.5,4); oval(light,x+5,y,4.5,1.7);
  // Rows of short coverts overlap three long dark-edged flight feathers.
  for (const [dx,dy] of [[10,9],[15,7],[20,4]]) {
    const a=x+dx, b=y+dy;
    poly(shadow,a-2,b-1,a+2,b-2,a+7,b+3,a+9,b+7,a+4,b+6,a,b+3);
    poly(base,a-2,b-1,a+1,b-2,a+5,b+2,a+7,b+5,a+2,b+3);
    line(mid,a,b-1,a+5,b+3);
    line(deep,a,b+3,a+3,b+6,a+7,b+8);
  }
  for (const [dx,dy] of [[4,4],[9,3],[14,2],[19,1],[9,7],[14,6],[19,5]]) {
    const a=x+dx,b=y+dy;
    line(shadow,a-2,b,a,b+2,a+3,b+3,a+3,b+1);
    line(mid,a-2,b-1,a,b+1,a+2,b+1);
    line(light,a-2,b-1,a,b);
  }
  line(light,x-1,y,x+3,y-3,x+9,y-3);
  line(mid,x+10,y-3,x+13,y-2);
  // Narrow feather shafts and alternating edges along the fold.
  for(const [u,v] of [[61,14],[66,11],[71,8]]) {
    line(shadow,u-2,y+v-1,u+2,y+v+2,u+3,y+v+1);
    line(mid,u-3,y+v-3,u+1,y+v,u+2,y+v);
    line(base,u,y+v+1,u+2,y+v+2);
  }
  line(light,51,y+2,54,y+4,55,y+2,57,y+3);
  line(shadow,56,y+9,59,y+10,58,y+7,61,y+9);
  // Layered primaries, shaded under the overlapping coverts.
  for (const [u,v] of [[54,11],[59,9],[64,7],[68,5]]) {
    line(deep,u,y+v,u+4,y+v+4,u+7,y+v+5);
    line(shadow,u,y+v-1,u+5,y+v+3,u+7,y+v+4);
    line(mid,u+2,y+v-1,u+5,y+v+1);
  }
  line(light,51,y,55,y-2,58,y-1);
  line(base,49,y+5,52,y+7,52,y+5,56,y+7,56,y+4,60,y+6);
  line(mid,56,y+3,60,y+5,61,y+3,65,y+5);
}

function adult(color, frame, dip=0, step=-1, appearance=0) {
  const art=canvas(W,H);
  let { poly, oval, line, pixel }=art;
  const [deep,shadow,base,mid,light]=color;
  const bob=[0,1,0,-2][frame];
  const h=20, t=h+bob;
  const y=47;
  // The game stores these traits on the adult. Draw each one at its
  // moving joint so its outline stays attached during walks and meals.
  if(appearance & 2) {
    const rise=[0,1,0,-1][frame];
    for(const [u,v] of [[55,16],[60,9],[68,8],[76,11],[81,16],[81,25]]) {
      const y=v+rise;
      poly(ink,59,39,u-3,y+6,u-2,y+2,u,y,u+2,y+2,u+2,y+7,64,39);
      poly(deep,60,38,u-2,y+6,u,y+1,u+1,y+4,u+1,y+7,63,38);
      poly(base,60,35,u-2,y+7,u,y+2,u+1,y+6,62,36);
      line(mid,61,33,u,y+6,u,y+3); line(light,u-1,y+6,u,y+2);
    }
  }
  fan(art,color,frame);
  // The knees are farther back than the feet.
  for(const [x,v] of [[37,85],[57,89]]) {
    if(step<0) leg(art,x,v,8,22,appearance & 1);
    else {
      const {reach,lift}=stride(step,x===57);
      const foot=47+Math.round(12*reach);
      const hock=Math.round(.44*x+.56*foot)+7;
      leg(art,foot,v-lift,hock-foot,22-lift,appearance & 1);
      // Keep the flexing hock attached to its thigh through the passing pose.
      poly(ink,x,50,hock-5,v-20,hock+5,v-20,x+11,50);
      poly(deep,x+2,51,hock-4,v-21,hock+3,v-21,x+9,51);
      poly(shadow,x+3,52,hock-2,v-23,hock+1,v-25,x+7,51);
    }
    const k=x+8, b=v-23;
    poly(ink,k-10,y,k+3,y,k+6,b,k+1,b-1,k-1,b+2,k-6,b-2);
    poly(deep,k-9,y,k+2,y,k+5,b-1,k,b-3,k-1,b+1,k-5,b-3);
    poly(shadow,k-9,y,k+1,y,k+3,b-4,k-1,b-6,k-1,b-2,k-5,b-5);
  }
  const rx=24,ry=16;
  oval(ink,46,y,rx,ry); oval(deep,46,y,rx-1,ry-1);
  oval(shadow,46,y-2,rx-1,ry-3); oval(base,46,y-4,rx-3,ry-5);
  oval(mid,49,y-6,rx-7,ry-7); oval(light,52,y-8,8,ry-10);
  if(dip) {
    // The throat flexes at the breast, the nape follows the crown.
    const u=27-Math.round(6*dip), v=t+Math.round(26*dip);
    for(let i=0;i<5;i++) {
      const c=[ink,deep,shadow,base,mid][i];
      const d=i*2;
      poly(c,u-7+i,v-4,u+8-i,v-3,39,34+i,48,37+i,49,47-i,
        40,53-d,37,61-d,34,56-d,31,65-d,28,60-d,25,63-d,20+i,54-i,u-8+i,v+8-i);
    }
    for (const [x,b] of [[23,48],[28,50],[33,49],[38,48],[30,55],[35,53]]) {
      line(shadow,x-2,b,x,b+3,x+3,b+1);
      line(light,x-2,b-2,x,b,x+2,b-2);
    }
    line(light,u-3,v+4,26,47,30,50);
  }else{
    // An arch of neck feathers flowing into the staggered chest feathers.
    const back=35, front=22;
    poly(ink,front-1,t-6,back-1,t-3,back,t+9,back+4,y-12,back+10,y-9,
      39,y+9,36,y+16,32,y+12,31,y+18,27,y+14,25,y+17,front,y+9,front-2,y+10,
      front-3,y+1,front-1,t+9);
    poly(deep,front,t-5,back-2,t-3,back-1,t+9,back+3,y-12,back+11,y-10,
      38,y+8,35,y+14,31,y+10,30,y+16,26,y+12,25,y+14,front+1,y+7,front-1,y+7,front-2,y+1,front,t+9);
    poly(shadow,front,t-5,back-3,t-3,back-2,t+8,back+4,y-12,back+12,y-9,
      40,y+5,36,y+11,33,y+7,30,y+13,27,y+8,25,y+11,front-1,y+3,front,t+9);
    poly(base,front,t-4,back-5,t,back-3,t+8,back+4,y-12,back+14,y-10,
      43,y+1,38,y+4,36,y+9,32,y+5,30,y+10,27,y+4,25,y+7,front-1,y,front+1,t+9);
    poly(mid,front+2,t+3,back-7,t+4,back-6,t+10,back-2,y-11,back+4,y-6,
      35,y-2,31,y+3,28,y-2,25,y+2,front+1,y-3);
    line(light,front+3,t+6,front+3,y-8,front+4,y-5);
    for(const [x,v] of [[25,0],[28,4],[32,0],[35,6],[39,2],[43,-3]]) {
      line(shadow,x,y+v,x+3,y+v+4,x+4,y+v+1);
      line(mid,x,y+v-1,x+2,y+v+2);
    }
    // Warm under-feathers and the light down the curve of the throat.
    for(const [a,b] of [[24,39],[29,41],[34,43],[38,45],[42,47],[46,46],[27,49],[32,52],[37,54],[43,55],[48,54]]) {
      line(base,a-2,b-2,a,b+1,a+2,b-1);
      line(mid,a-1,b-2,a,b,a+2,b-2);
      if(a<38) line(light,a-1,b-4,a,b-2);
    }
    poly(shadow,24,t+8,31,t+5,32,t+12,29,t+11,26,t+14,26,t+11,24,t+12);
    line(light,24,t+13,24,37,25,40,26,39);
    line(mid,28,t+12,29,35,30,37);
    line(base,39,57,42,58,43,56,46,59,46,56,50,58,50,55,54,57);
    line(shadow,40,60,43,61,45,60,48,61,51,59);
  }
  wing(art,color,frame,step);
  // A curl of soft down under the wing and narrow golden edging on the coverts.
  line(deep,46,51,50,55,50,52,54,56,53,52,57,54);
  line(base,41,52,44,55,44,53,47,55); line(mid,41,51,43,53);
  line(light,50,37,54,35,59,37); line(mid,54,40,58,41,60,40,63,42);
  if(!dip) {
    for(const [u,v] of [[24,34],[28,38],[35,41],[26,44],[32,46],[37,49]]) {
      line(shadow,u-1,v,u+1,v+4,u+3,v+2);
      line(mid,u-1,v-1,u+1,v+2,u+3,v);
      line(light,u,v,u+1,v+1);
    }
    line(light,23,35,22,42,24,49);
    line(deep,21,50,24,56,25,55,27,60);
    line(shadow,25,56,27,59,28,56,31,61,32,58);
  }
  const head=joint(art,20,t,-6*dip,26*dip,-.61*dip);
  ({ poly,line,pixel,oval }=head);
  // Long swept plumes of the adult.
  for(const [a,b,u,v] of [[14,-8,22,-14],[17,-8,31,-16],[22,-6,40,-14],[24,-3,45,-9],[26,0,44,-1],[27,2,40,7]]) {
    const x=u,y=t+v;
    poly(ink,a,t+b,x-6,y-1,x,y,x-2,y+4,a+2,t+b+6);
    poly(deep,a+1,t+b,x-4,y,x-1,y+1,x-3,y+4,a+2,t+b+5);
    poly(base,a+1,t+b,x-4,y,x-1,y+1,x-4,y+3,a+2,t+b+4);
    line(mid,a+1,t+b,x-3,y+1);
    line(light,x-6,y+1,x-3,y,x-2,y);
    line(shadow,x-5,y+3,x-2,y+2);
    pixel(x-1,y+1,mid);
    line(light,a+1,t+b+1,x-4,y+1);
    line(base,x-3,y+2,x-2,y+1);
  }
  // Fine cheek feathers and a single glossy eye in profile.
  const r=13;
  oval(ink,20,t,r,10); oval(shadow,20,t,r-1,9);
  oval(base,19,t-1,r-2,8); oval(mid,18,t-3,r-4,6);
  poly(shadow,22,t-7,32,t-9,30,t-5,36,t-5,30,t,35,t+4,28,t+3,32,t+8,21,t+6);
  poly(base,19,t-8,29,t-10,25,t-6,33,t-6,29,t-1,33,t+2,26,t+1,29,t+6,21,t+4);
  poly(mid,13,t-6,25,t-10,23,t-6,30,t-7,23,t-2);
  line(light,12,t-5,18,t-8,23,t-9,21,t-7);
  line(light,23,t-4,27,t-5);
  poly(light,12,t,20,t+3,25,t+2,23,t+5,26,t+7,17,t+8,12,t+6);
  line(shadow,27,t-3,32,t-4,30,t-2);
  line(mid,27,t,32,t+1);
  line(light,28,t+3,31,t+4);
  line(shadow,24,t+3,28,t+3,27,t+1,32,t+1);
  line(mid,26,t+1,30,t+2,29,t,33,t);
  line(light,25,t-3,31,t-5);
  line(mid,18,t-5,22,t-7,21,t-5,26,t-7);
  line(light,12,t-4,15,t-6,19,t-6);
  line(base,17,t+6,21,t+7,25,t+5);
  line(shadow,13,t-4,20,t-6,25,t-6,30,t-8);
  line(light,14,t-5,19,t-7,24,t-7,29,t-9);
  line(mid,28,t+3,34,t+4,37,t+3);
  line(deep,31,t+5,34,t+6,37,t+6);
  eye(head,21,t,frame);
  if (frame<2) {
    line('ad5e33',20,t+3,22,t+4,24,t+2);
    pixel(22,t+3,'ffd990'); pixel(19,t-2,white);
  }
  oval('f59660',24,t+5,2.7,1.1); pixel(23,t+5,'ffd28b');
  // Broad hooked upper mandible with a dark tip and a separate lower bill.
  const x=1, gap=dip>.7 && frame===0?4:frame===3?2:0;
  poly(ink,x+4,t+3,18,t+4,14,t+9+gap,x+5,t+8+gap);
  poly('b45d35',x+5,t+5,16,t+5,14,t+8+gap,x+7,t+7+gap);
  line('f7b653',x+7,t+7+gap,13,t+7+gap,15,t+6+gap);
  if(gap) line('fc7674',x+8,t+7,13,t+7);
  poly(ink,x,t+1,x+3,t-3,12,t-6,15,t-3,14,t+2,18,t+5,10,t+6,x+4,t+7,x+2,t+10,x,t+6);
  poly('834133',x+1,t+1,x+4,t-3,12,t-5,14,t-3,13,t+2,16,t+4,10,t+5,x+3,t+6,x+2,t+8,x+1,t+5);
  poly('e77c32',x+2,t+1,x+4,t-3,12,t-5,13,t+1,15,t+4,x+5,t+4,x+3,t+5);
  poly('ffb941',x+3,t,x+5,t-3,12,t-5,12,t,14,t+3,x+6,t+3);
  line('ffe992',x+3,t,x+5,t-3,12,t-5);
  // The smooth bridge breaks into a dark hooked tip and curved smile.
  line('b35b28',3,t+3,6,t+5,13,t+5,16,t+4);
  line('673435',2,t+5,3,t+8,5,t+6,12,t+6,17,t+4);
  line('573239',3,t+8,3,t+9);
  line('f1a440',6,t+3,8,t+4,13,t+4);
  line('82412c',10,t-2,11,t-1); pixel(x+5,t-1,'fffbc7');
  line('fff3b0',5,t-1,7,t-3,9,t-3);
  line('ffd378',10,t,11,t+1);
  line('fcceb0',15,t-2,15,t+1,17,t+3);
  if(appearance & 4) {
    // The deeper bill has a ridged culmen and a long, dark keratin hook.
    poly(ink,0,t,3,t-5,9,t-8,13,t-8,16,t-5,16,t,19,t+4,12,t+7,7,t+8,3,t+14,1,t+11,0,t+7);
    poly('774039',1,t,4,t-5,11,t-7,15,t-5,15,t,18,t+4,12,t+6,6,t+7,3,t+12,1,t+7);
    poly('cf692c',2,t,5,t-5,11,t-7,14,t-5,14,t,17,t+3,11,t+5,5,t+6,2,t+8);
    poly('fba528',2,t+1,4,t-3,10,t-6,13,t-5,13,t,15,t+3,10,t+4,5,t+4);
    poly('ffd567',2,t,6,t-5,10,t-6,12,t-5,9,t-3,6,t-1,4,t+2);
    line(white,3,t-1,6,t-4,10,t-6,12,t-6);
    line('993f26',10,t-2,12,t-2,13,t);
    line('ffdf70',10,t-1,11,t,12,t);
    line('8a462e',2,t+4,5,t+5,8,t+5);
    line('4d2b39',1,t+5,3,t+8,3,t+11);
    pixel(3,t+4,'ffdb7e');
  }
  return outline(art);
}

function sheet(name, rows, draw) {
  const art=canvas(W*4,H*rows);
  for(let i=0;i<rows;i++) for(let j=0;j<4;j++) art.paste(draw(i,j),W*j,H*i);
  save(name,art,3);
}
sheet('nest',2,(i,j)=>nest(i===1,j));
sheet('chick',5,(i,j)=>chick(plumage[i],j));
sheet('adolescent',5,(i,j)=>adolescent(plumage[i],j));
sheet('adult',5,(i,j)=>adult(plumage[i],j));

// Four stable poses with a natural forelock, scarf and apron. Use the
// same keeper on the Play tile as in the live scene.
const keeper=canvas(64*4,80);
const poses=[
  ['hold0',{look:1}], ['hold1',{look:1}],
  ['hold1',{blink:true,wag:0}], ['hold0',{ear:-3,look:2,head:-1,wag:2,hands:-2}],
];
poses.forEach(([pose,opts],i)=>{
  const data=dog([pose,{...opts,stable:true}],false);
  keeper.paste({width:64,height:80,data},64*i,0);
});
save('biscuit',keeper);

const tile=canvas(200,100);
tile.paste(hall,0,-7);
tile.paste(keeper,29,17,0,0,64,80);
tile.paste(food,46,69);
tile.paste(adult(plumage[0],0),92,-1);
tile.paste(heart(),86,47);
save('tile',tile);

// One set of poses and cues drives React Native, the web build and Ashita.
require('./stable_trail.cjs')({canvas,save,dice});
require('./stable_actions.cjs')({
  canvas,save,dog,plumage,chick,adolescent,adult,tiles,check,dir,
  kit:process.argv.includes('--kit') ? path.resolve(process.argv[process.argv.indexOf('--kit')+1]) : null,
});
