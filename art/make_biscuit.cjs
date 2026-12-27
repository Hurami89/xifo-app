/**
 * Biscuit, master artisan and weather presenter. Original 64 x 80 pixel art.
 * node art/make_biscuit.cjs [--kit path/to/FFXISOLO]
 * --check compares the shipped frames and motion tables without writing them.
 * Uses pngjs from the Expo toolchain. No runtime package on either client.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PNG}=require('pngjs');
const {craft,weather,workshop,broadcast}=require('./biscuit-motion.cjs');
const app=path.resolve(__dirname,'..');
const check=process.argv.includes('--check');
const args=require.main!==module ? [] : process.argv.slice(2).filter(t=>t!=='--check');
if(args.length && (args.length!==2 || args[0]!=='--kit'))throw Error('Use [--kit path] [--check]');
const kit=args.length?path.resolve(args[1]):null;
if(kit)for(const n of ['craftzilla','weather'])assert(fs.existsSync(path.join(kit,'addons-src',n,n+'.lua')), 'Not a game kit: '+kit);
const W = 64, H = 80;
const palette = {
  K:'231526', k:'493043', b:'713739', B:'a45835', a:'cc7944', f:'eea65d', h:'ffca81',
  p:'ee8275', P:'ffad91', C:'fff3d5', c:'edc297', w:'ffffff', i:'251326', r:'7d203d',
  R:'c22441', s:'f64a48', t:'ff7680', l:'ffb0a0', G:'ffcb54', g:'c47a27', Y:'fff2a2',
  D:'34406a', d:'68649a', S:'a5afcf', V:'ebe9fb', n:'233464', N:'36549a', u:'5883cb',
  v:'41256d', m:'6b379a', M:'a564cf', z:'092d49', Z:'006084', T:'00acbc', A:'55f0f0',
};
const colours = Object.fromEntries(Object.entries(palette).map(([key,hex])=>[key,parseInt(hex+'ff',16)]));
function dog([pose,opts={}],forecast) {
  const width = opts.offer ? 80 : W;
  const img = Buffer.alloc(width*H*4);
  const cheer=pose==='cheer',sad=pose==='oops',wow=pose==='wow',work=pose.startsWith('work');
  const pointing=pose.startsWith('point'),speaking=forecast && (pose==='talk0'||pose==='point0');
  const bounce=opts.head ?? (cheer?-3:sad?2:Number(pose.endsWith('1')));
  const body=opts.body ?? (cheer?-2:0);
  const wag=opts.wag ?? (cheer||wow?2:pose==='talk0'?0:bounce?1:-1);
  let shift=0, turn=0;
  // All drawing is on the logical grid. One named shade is one material step.
  function dot(x,y,col){
    y+=shift; x+=turn;
    if(x<0||x>=width||y<0||y>=H)return;
    assert(col in colours,col);
    img.writeUInt32BE(colours[col],(width*y+x)*4);
  }
  function box(x,y,r,b,col){for(let j=y;j<=b;j++)for(let i=x;i<=r;i++)dot(i,j,col)}
  function stroke(col,...pts){
    for(let j=0;j<pts.length-2;j+=2){
      const x=pts[j],y=pts[j+1],dx=pts[j+2]-x,dy=pts[j+3]-y,len=Math.max(Math.abs(dx),Math.abs(dy),1);
      for(let i=0;i<=len;i++)dot(x+Math.round(i*dx/len),y+Math.round(i*dy/len),col);
    }
  }
  function poly(col,...pts){
    const ys=pts.filter((_,i)=>i%2);
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const xs=[];
      for(let i=0;i<pts.length;i+=2){
        const j=(i+2)%pts.length,a=pts[i+1],b=pts[j+1];
        if((a<=y&&y<b)||(b<=y&&y<a))xs.push(pts[i]+(y-a)*(pts[j]-pts[i])/(b-a));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2)box(Math.ceil(xs[i]),y,Math.floor(xs[i+1]),y,col);
    }
    stroke(col,...pts,pts[0],pts[1]);
  }
  function oval(cx,cy,rx,ry,col){
    for(let y=Math.ceil(cy-ry);y<=cy+ry;y++)for(let x=Math.ceil(cx-rx);x<=cx+rx;x++)
      if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)dot(x,y,col);
  }
  function stamp(x,y,rows){
    rows.forEach((row,j)=>[...row].forEach((col,i)=>{if(col!=='.')dot(x+i,y+j,col)}));
  }
  function mirrored(s,fn,col,...pts){fn(col,...pts.map((v,i)=>i%2?v:(s===1?63-v:v)))}
  function paw(x,y,raised=false){
    oval(x,y,5.7,5.5,'K');oval(x,y,4.8,4.6,'B');oval(x,y-1,4.7,3.8,'f');
    oval(x-1,y-2,2.7,1.7,'h');
    if(raised){
      for(const a of [-3,0,3])oval(x+a,y-2+(a?1:0),1,1.3,'b');
      oval(x,y+1,2.3,1.7,'b');box(x-1,y,x,y,'p');
    }else{stroke('a',x-2,y+2,x-2,y+3);stroke('a',x+1,y+2,x+1,y+3)}
  }
  // Tail and small cream toes stay behind the work clothes.
  const tx=56+wag*2;
  if(sad){
    poly('K',44,65,54,67,59,72,59,76,55,77,50,72,45,71);
    poly('a',45,66,53,68,58,73,58,75,56,76,50,71,45,70);
  }else{
    shift=body;
    poly('K',44,65,51,62,tx-2,54,tx,52,tx+2,53,tx+3,57,tx+1,62,54,69,46,71);
    poly('B',45,66,52,62,tx-1,54,tx+1,54,tx+2,57,tx,62,53,68,46,70);
    poly('f',45,66,52,62,tx-1,54,tx+1,54,tx,59,53,66,48,68);
    stroke('h',tx-1,55,tx-1,57);
  }
  shift=0;
  for(const x of [22,42]){
    oval(x,75.7,6.8,4,'K');oval(x,75.6,5.6,3.1,'B');oval(x,75,5,2.8,'f');
    oval(x,76.5,3.8,2.05,'c');box(x-2,76,x+2,77,'C');dot(x-1,78,'a');dot(x+2,78,'a');
  }
  shift=body;
  oval(31.5,63,17.8,14,'K');oval(31.5,63,16.6,13,forecast?'n':'v');
  for(const s of [-1,1]){
    mirrored(s,poly,'K',26,51,18,53,13,59,14,65,21,68,26,61);
    mirrored(s,poly,forecast?'N':'S',24,52,18,54,14,59,15,64,20,66,25,60);
    mirrored(s,poly,forecast?'u':'V',22,53,18,54,14,59,16,61,21,58);
    mirrored(s,stroke,forecast?'N':'w',15,59,18,56,20,56);
    mirrored(s,stroke,'D',14,63,20,61,22,62);
  }
  if(forecast){
    poly('N',19,56,29,64,31,74,25,74,20,71);
    poly('V',24,51,40,51,32,65);poly('w',26,52,32,56,38,52);
    poly('r',29,53,34,53,33,57,34,63,32,66,29,63,30,57);
    poly('R',29,53,33,53,32,57,33,63,32,64,30,63,31,57);
    stroke('s',30,54,32,54);stroke('s',31,59,31,62);
    for(const s of [-1,1]){
      mirrored(s,poly,'D',24,50,20,56,23,57,21,59,31,68,30,63);
      mirrored(s,poly,'u',24,51,21,55,25,57,23,59,30,65);
      mirrored(s,stroke,'G',21,55,23,53,25,53);
      mirrored(s,stroke,'u',21,71,26,73,29,73);
    }
    box(31,67,32,74,'D');for(const y of [67,71]){box(31,y,32,y+1,'g');dot(31,y,'Y')}
    stroke('C',37,59,39,58,41,59);
  }else{
    poly('v',23,55,40,55,44,72,39,76,24,76,20,73);
    poly('m',25,58,38,58,39,72,35,74,27,74,23,72);
    stroke('M',25,61,25,66,24,69);
    stroke('G',23,71,24,73,27,74,36,74,39,73,40,71);
    stroke('G',25,60,38,60);
    stamp(29,61,['..G..','.GYG.','GGmGG','.GGG.','..G..']);
    for(const x of [22,38]){
      box(x,52,x+3,63,'K');box(x+1,53,x+2,62,'B');
      stamp(x-1,56,['KKKKKK','KYGGGK','KGbbgK','KGgggK','KKKKKK']);
    }
    box(18,67,46,70,'K');box(18,68,45,69,'b');box(21,68,41,68,'B');
    stamp(28,66,['KKKKKKK','KYGGGGK','KGbbbgK','KGGGbgK','KgggggK','KKKKKKK']);
    // Separate tool roll and brass-headed miniature mallet.
    stamp(12,65,['..KKKKKKK.','.KBBBBBBbK','KaaaaaaBbK','KBbbbbbbKK','KbbGYgbbKK','KBbgGgbBbK','KaBBBBbBbK','KBBbbbbbKK','.KKKKKKKK.']);
    stamp(42,66,['..KKKKKK.','.KbBBBBbK','KbbaaaaBK','KbBBBBbbK','KBbGGbbbK','KabbgBbbK','KBBbbbbKK','.KKKKKK..']);
    if(!opts.stable) stamp(44,60,['.KKKK....','KSGYGKK..','KDGGGGGKK','.KggggGSK','..KKBBgDK','...KaKKK.','..KBbK...','..KaK....','.KbBK....','.KKK.....']);
    // The knotted, windswept scarf sits above the apron.
    poly('K',36,52,48,49,52,51,48,54,51,58,46,57,42,55,32,59,19,53,23,49);
    poly('r',20,52,23,50,42,50,46,51,32,58);
    poly('R',21,52,24,51,41,51,32,56);
    stroke('s',25,53,32,55,38,52);
    poly('R',44,52,48,50,50,51,47,53,44,53,49,57,45,56,42,53);
    oval(42,52,2.6,2.3,'r');oval(42,51,1.5,1.6,'s');
  }
  // Folded rose ears, fawn cheeks and an ivory blaze are shared by both jobs.
  shift=bounce;
  for(const s of [-1,1]){
    const flop=(sad?5:wow?-1:Math.max(0,bounce))+(s===1?(opts.ear||0):0);
    mirrored(s,poly,'K',21,23,14,16,6,20,3,27+flop,6,30+flop,16,28+flop);
    mirrored(s,poly,'B',20,23,14,17,7,21,4,27+flop,6,29+flop,15,27+flop);
    mirrored(s,poly,'f',18,23,14,18,7,21,5,25+flop,8,23,13,21);
    mirrored(s,poly,'p',15,21,8,23,8,26+flop,12,25+flop,16,23);
    mirrored(s,stroke,'P',10,23,13,22);
  }
  oval(31.5,34.5,25,18.4,'K');
  oval(31.5,34.5,23.8,17.5,'B');
  oval(31.5,34,23.3,16.5,'a');
  oval(31.5,33,22.5,16.2,'f');
  for(const s of [-1,1]){
    const x=s===1?46:17;
    oval(x,43,10.3,7.7,'K');oval(x,42,9.6,7.7,'B');
    oval(x,41,9.6,7.8,'a');oval(x,40,9.2,7.6,'f');
    oval(x,43,2.8,1.6,'p');box(x-1,42,x+1,42,'P');
  }
  turn=opts.turn||0;
  oval(31.5,44.5,13,8.8,'b');oval(31.5,44,12.6,8.6,'c');
  oval(31.5,43,12.3,8.6,'C');poly('C',29,22,34,22,34,29,35,36,39,41,24,41,28,35,29,31);
  stroke('w',30,26,30,31);oval(21,30,4,1.5,'h');
  turn=0;
  if(forecast || opts.stable){
    // Natural fawn crown and folded ears for the broadcast and stable.
    // The jeweller's goggles and leather strap belong to the workshop.
    poly('K',20,21,25,16,23,14,29,15,35,12,34,16,41,15,38,20);
    poly('a',20,22,26,17,25,15,29,16,34,13,33,17,39,16,37,21);
    poly('f',20,23,27,18,26,16,29,17,33,15,32,18,38,17,35,23);
    poly('c',29,24,30,19,32,17,32,19,34,21,35,26);
    poly('C',29,25,30,20,31,19,33,21,34,24);
    poly('h',14,28,18,23,25,21,26,23,22,24,19,27);
    stroke('h',36,21,41,22,45,25);
    stroke('C',17,26,20,24,22,24);
    for(const s of [-1,1]){
      mirrored(s,stroke,'b',6,29,9,27,12,23,15,22);
      mirrored(s,stroke,'a',8,29,10,27,12,25);
      mirrored(s,stroke,'P',8,25,9,24,11,24);
    }
  }else{
   for(const s of [-1,1]){
    mirrored(s,poly,'K',7,31,11,25,20,20,21,26,14,30,8,35);
    mirrored(s,stroke,'b',8,31,13,26,18,24);mirrored(s,stroke,'B',9,31,14,26,16,26);
    mirrored(s,poly,'g',11,26,14,23,17,26,14,29);
    mirrored(s,stroke,'Y',11,26,14,23,16,25);
    mirrored(s,poly,'b',12,26,14,24,16,26,14,28);
  }
  // Turquoise lenses deliberately stay above the eyes in every crafting pose.
  box(28,17,35,22,'K');box(28,18,35,20,'g');box(30,18,33,19,'G');box(31,18,32,18,'Y');
  for(const x of [23,40]){
    oval(x,19.5,8.5,8,'K');oval(x,19.5,7.3,7,'b');oval(x,19,7.1,6.6,'g');
    oval(x,18.5,7,5.8,'G');oval(x,18.5,6.1,5,'Y');oval(x,18.5,5.8,4.7,'k');
    oval(x,18.5,5,4,'z');oval(x,19,5,3.4,'Z');oval(x+1,19.5,3.6,2.9,'T');
    stroke('A',x-1,22,x+4,18);stroke('A',x+1,22,x+4,20);
    stroke('w',x-4,18,x-1,15);stroke('w',x-3,18,x-1,16);
    box(x-2,13,x+1,13,'Y');dot(x+4,15,'w');
    const edge=x===23?x-5:x+5;box(edge-1,22,edge+1,24,'b');box(edge,22,edge+1,23,'G');dot(edge,22,'Y');
  }
  }
  if(opts.stable) {
    // Soft cheek tufts and backlit ear tips match the trail portrait.
    for(const side of [-1,1]){
      mirrored(side,stroke,'h',9,38,11,36,12,37,14,35);
      mirrored(side,stroke,'C',11,24,14,21,17,22);
      mirrored(side,stroke,'a',12,45,15,47,16,46,19,48);
      mirrored(side,stroke,'P',13,42,14,41);
      mirrored(side,stroke,'p',16,43,17,42);
    }
    stroke('h',23,20,26,18,27,20,30,16);
    stroke('C',27,22,29,20,28,23,29,23);
    stroke('h',35,19,38,18,36,20);
  }
  turn=opts.turn||0;
  for(const eye of [22,41]){
    const x=eye+(opts.look||0), sign=eye===22?1:-1;
    if(opts.blink){
      stroke('K',x-4,37,x-1,38,x+2,38,x+4,37);box(x-2,37,x+2,37,'K');
      stroke('B',x-3,33,x+1,32,x+2,32);
    }else if(cheer||opts.smile){
      stroke('K',x-4,38,x-2,35,x+1,35,x+4,38);stroke('K',x-3,38,x-1,36,x+1,36,x+3,38);
    }else if(work){
      stroke('B',x-3*sign,32,x+3*sign,34);stroke('K',x-3*sign,36,x+1*sign,37,x+4*sign,37);box(x-2,37,x+2,38,'K');
    }else if(sad){
      stroke('b',x-3*sign,34,x+2*sign,32);stroke('K',x-4,36,x-2,38,x+2,38,x+4,36);box(x-2,39,x+2,39,'K');
    }else{
      const radius=wow?5:3.9;
      oval(x,37,radius,radius+.3,'i');oval(x,38,radius-1,radius-1,'b');
      oval(x,36,radius-.6,radius-1,'i');box(x-2,35,x-1,36,'w');dot(x-3,36,'w');
      box(x+1,39,x+2,39,'h');if(wow){box(x+1,38,x+2,39,'w');dot(x-2,40,'w')}
      if(opts.stable){dot(x+1,38,'C');dot(x-2,39,'B');dot(x,40,'a')}
      stroke('B',x-2,32-(wow?2:0),x+1,31-(wow?2:0),x+2,31-(wow?2:0));
    }
  }
  stamp(27,39,['..KKKKKK..','.KkSSkkkK.','KKkkkkiiiK','KiiiiiiiiK','.KiiiiiiK.','...KiKK...','....K.....']);
  if(opts.mouth==='o'){
    oval(32,48,2.6,2.9,'K');oval(32,48,1.5,2,'r');box(31,49,33,49,'t');
  }else if(cheer||speaking){
    stamp(25,45,['KK....K....KK','.KKKKKKKKKKK.','.KrrrrrrrrrK.','..KrtttttrK..','...KtltrtK...','....ttttt....','.....rrr.....']);
  }else if(wow){
    stamp(28,45,['..KKKK..','.KrrrrK.','.KrrrrK.','.KttttK.','..KttK..','...KK...']);
  }else if(sad){
    stroke('K',26,49,28,47,31,48,34,47,37,49);
    stamp(51,28,['..Z..','.ZAZ.','.ZAAZ','ZAwAZ','ZAAAZ','.ZZZ.']);
  }else{
    stroke('K',25,45,27,47,30,47,31,46,33,47,36,47,38,45);
    // Close his mouth between words. In the old broadcast idle1 and talk1 coincided.
    if(pose!=='talk1' && pose!=='point1')stamp(work?(pose==='work0'?35:36):32,47,['rtttr','rlttr','rtttr','.rtr.']);
  }
  shift=body; turn=0;
  if(opts.offer){
    // Biscuit reaches across the basket. The cuff follows his wrist.
    const [x,y]=opts.offer;
    const ex=Math.round((x+46)/2),ey=Math.round((y+60)/2)+2;
    poly('K',41,57,46,54,ex,ey-5,x+1,y-4,x+3,y+4,ex+1,ey+5,43,66,40,61);
    poly('B',42,57,46,55,ex,ey-4,x+1,y-3,x+2,y+3,ex+1,ey+4,43,65,41,61);
    poly('f',43,57,ex,ey-3,x,y-3,x+1,y+1,ex,ey+3,46,64);
    stroke('h',ex,ey-2,x,y-3);
    poly('D',42,56,47,54,ex,ey-5,ex-1,ey+4,46,66,41,63);
    poly('S',43,56,47,55,ex-1,ey-4,ex-3,ey+3,46,65,42,62);
    stroke('w',43,57,47,55,ex-2,ey-4);
    stroke('D',ex,ey-4,ex-2,ey+4);
    stroke('g',ex+1,ey-4,ex-1,ey+3);
    stroke('G',ex+1,ey-4,ex,ey);
    paw(18,67); paw(x,y);
  }else if(cheer){
    const r=opts.raise||0;
    for(const s of [-1,1]){
      mirrored(s,poly,'K',22,56,13,44+r,7,45+r,11,54+r,17,62);
      mirrored(s,poly,forecast?'N':'V',20,56,12,45+r,8,46+r,12,53+r,17,60);
      mirrored(s,stroke,'g',11,52+r,15,48+r);mirrored(s,stroke,'G',12,53+r,16,49+r);
      paw(s===1?54:10,45+r,true);
    }
    for(const [x,y] of [[3,15],[52,9],[57,23]])stamp(x,y+r,['.rr.rr.','rptrttr','rtttttr','.rtttr.','..rtr..','...r...']);
  }else if(pointing){
    const {tx:starX=4,ty:starY=32}=opts;
    const py=55+Math.round((starY-32)/2);
    poly('K',18,56,7,py-4,4,py+1,17,64);poly('N',17,57,7,py-3,6,py+1,17,62);
    stroke('G',11,py+4,13,py);
    stroke('K',starX,starY,6,py+1);stroke('g',starX+1,starY,7,py+1);
    stamp(starX-4,starY-3,['....g....','...gYg...','...gYg...','.gGwwwGg.','..gGYYg..','...GYG...','..gGgGg..','..g...g..']);
    paw(6,py);paw(46,66);
  }else if(forecast){
    paw(18,66);shift+=opts.mic||0;
    box(43,53,47,66,'K');box(44,53,45,62,'d');box(42,58,48,60,'r');box(43,58,47,59,'R');
    oval(45,54,4.8,4.7,'K');oval(45,54,3.9,3.9,'d');oval(44.5,53.5,3.2,3.2,'S');
    for(const y of [52,54,56])box(43,y,47,y,'D');box(43,51,44,52,'w');paw(45,64);
  }else{
    const dx=(sad?14:11)+(opts.wide||0), y=(sad?68:67)+(opts.hands||0), tilt=opts.tilt||0;
    paw(32-dx,y+tilt);paw(32+dx,y-tilt);
  }
  return img;
}

// The app crops tightly. D3D8 needs the same rows padded to power-of-two bounds.
const cols=8, rows=3, up=4, width=W*cols*up, height=H*rows*up;
function sheet(order,forecast) {
  assert.equal(order.length,cols*rows);
  const data=Buffer.alloc(width*height*4);
  order.forEach((pose,i)=>{
    const pixels=dog(pose,forecast);
    const left=i%cols*W, top=Math.floor(i/cols)*H;
    for(let y=0;y<H;y++){
      const row=((top+y)*up*width+left*up)*4;
      for(let x=0;x<W;x++){
        const c=pixels.readUInt32BE((y*W+x)*4);
        for(let n=0;n<up;n++)data.writeUInt32BE(c,row+(x*up+n)*4);
      }
      for(let n=1;n<up;n++) data.copy(data,row+n*width*4,row,row+W*up*4);
    }
  });
  return {data,width,height};
}
function pad(source,w,h){
  const data=Buffer.alloc(w*h*4);
  assert(source.width<=w&&source.height<=h);
  for(let i=0;i<source.height;i++)source.data.copy(data,i*w*4,i*source.width*4,(i+1)*source.width*4);
  return {data,width:w,height:h};
}
function output(file,bytes) {
  if(!check){fs.writeFileSync(file,bytes);return;}
  if(file.endsWith('.png')){
    const a=PNG.sync.read(fs.readFileSync(file)), b=PNG.sync.read(bytes);
    assert(a.width===b.width && a.height===b.height && a.data.equals(b.data),'Stale sprites: '+file);
  }else assert.equal(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')===bytes,true,'Stale motion: '+file);
}
function lua(data){
  return '-- Generated by xifo-app/art/make_biscuit.cjs. Rebuild both targets together.\nreturn {\n'+
    Object.entries(data).map(([key,value])=>'  '+key+' = '+(Array.isArray(value)?
      '{\n'+value.map(row=>'    {' + row.join(',') + '},').join('\n')+'\n  }':value)+',').join('\n')+'\n}\n';
}
module.exports = { dog };
if(require.main===module) main();

function main(){
  for(const [job,folder,base,poses,table] of [
    ['craft','craftzilla','biscuit',craft,workshop],['weather','weather','newsdog',weather,broadcast],
  ]){
    const src=sheet(poses,job==='weather');
    output(path.join(app,'assets',job,base+'.png'),PNG.sync.write(src));
    output(path.join(app,'src',job==='craft'?'crafting':job,'motion.json'),JSON.stringify(table)+'\n');
    if(kit){
      const dir=path.join(kit,'addons-src',folder);
      output(path.join(dir,'assets',base+'.png'),PNG.sync.write(pad(src,2048,1024)));
      output(path.join(dir,'motion.lua'),lua(table));
      if(job==='craft')for(const [name,w,h] of [['workshop',1024,512],['crystal',128,1024]]){
        const original=PNG.sync.read(fs.readFileSync(path.join(app,'assets','craft',name+'.png')));
        const file=path.join(dir,'assets',name+'.png');
        const target=pad(original,w,h);
        if(fs.existsSync(file)){
          const cached=PNG.sync.read(fs.readFileSync(file));
          if(cached.width===w&&cached.height===h&&cached.data.equals(target.data))continue;
        }
        output(file,PNG.sync.write(target));
      }
    }
  }
  console.log('Biscuit '+(check?'verified':'built')+' for the app'+(kit?' and both game addons':'')+'.');
}
