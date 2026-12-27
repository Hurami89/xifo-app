/**
 * Animation source for the XIFO app and the Ashita add-on. All coordinates
 * are whole pixels on a 200 x 116 stage. The clients only select and crop
 * prepared frames. No device evaluates the game rules to play an animation.
 */
'use strict';
const { PNG }=require('pngjs');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const trot=require('./stable_trot.cjs');

module.exports=function build({canvas,save,dog,plumage,chick,adolescent,adult,tiles,check,dir,kit}) {
  const ink='28192f', ivory='fff8d2';
  const frames=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const cells={stall:[1,1],heart:[1,1],basket:[1,1],biscuit:[4,1],nest:[4,2],
    horizon:[1,1],path:[1,1],verge:[1,1]};
  function atlas(name,w,h,n,rows,render,scale=3) {
    const sheet=canvas(w*n,h*rows);
    for(let r=0;r<rows;r++)for(let i=0;i<n;i++){
      const img=render(i,r);
      assert(img.width===w && img.height===h,name);
      sheet.paste(img,w*i,h*r);
    }
    cells[name]=[n,rows];
    save(name,sheet,scale);
  }
  const bitePose=i=>[[0,0,0,0,2,3][i],[.14,.38,.68,1,1,.82][i],-1];
  const stepPose=i=>[[1,0,0,0,1,0,0,0][i],0,i];
  // Lower the head in an arc, open and close the bill independently.
  for(const [name,draw] of Object.entries({chick,adolescent,adult})){
    cells[name]=[4,5];
    atlas(name+'_bite',84,102,6,5,(i,c)=>draw(plumage[c],...bitePose(i)));
    atlas(name+'_step',84,102,8,5,(i,c)=>draw(plumage[c],...stepPose(i)));
  }

  // progress.a holds the game's large talons, full tail and large beak bits.
  // Pack only the pixels that change. Reuse the beak and claws across colors,
  // and deduplicate the repeating poses to avoid shipping 40 full bird sheets.
  const variants=[], traits={}, seen=new Map();
  const tw=56,th=40;
  function overlay(pose,bit) {
    const blocks=plumage.map(color=>{
      const plain=adult(color,...pose), marked=adult(color,...pose,bit);
      const tile=canvas(tw,th);
      let x=plain.width,y=plain.height;
      const pixels=[];
      for(let i=0;i<plain.data.length;i+=4){
        const rgba=marked.data.readUInt32BE(i);
        if(rgba===plain.data.readUInt32BE(i)) continue;
        // A shifted outline can leave an existing ink edge in place.
        if(!rgba){
          assert(plain.data.readUInt32BE(i)===parseInt(ink+'ff',16));
          continue;
        }
        const u=i/4%plain.width, v=Math.floor(i/4/plain.width);
        pixels.push([u,v,rgba]);
        x=Math.min(x,u); y=Math.min(y,v);
      }
      assert(pixels.length>0);
      for(const [u,v,rgba] of pixels){
        assert(u-x<tw && v-y<th,'Trait crop too small');
        tile.data.writeUInt32BE(rgba,4*((v-y)*tw+u-x));
      }
      return {x,y,tile};
    });
    const {x,y,tile}=blocks[0];
    for(const other of blocks) assert(other.x===x && other.y===y);
    const stride=blocks.every(b=>b.tile.data.equals(tile.data))?0:1;
    const selected=stride?blocks:[blocks[0]];
    const id=Buffer.concat(selected.map(b=>b.tile.data)).toString('base64');
    if(!seen.has(id)){
      seen.set(id,variants.length);
      for(const b of selected)variants.push(b.tile);
    }
    return [seen.get(id),x,y,stride];
  }
  for(const [name,n,pose] of [['adult',4,i=>[i,0,-1]],['adult_bite',6,bitePose],['adult_step',8,stepPose]]){
    traits[name]=frames(n,i=>[1,2,4].map(bit=>overlay(pose(i),bit)));
  }
  const cols=9;
  atlas('traits',tw,th,cols,Math.ceil(variants.length/cols),
    (i,r)=>variants[i+r*cols]||canvas(tw,th),2);

  atlas('trot',80,80,8,1,i=>trot({canvas,dog},i));
  atlas('joy',64,80,4,1,i=>({
    width:64,height:80,data:dog(['cheer',{stable:true,ear:-2,head:-2-i%2,wag:[-1,0,2,0][i],raise:[3,1,0,1][i]}],false),
  }));

  // Biscuit's paw starts in the basket and rises to the height of this bird.
  // The last frames alternate a smile and a blink as the beak closes.
  const offers=[
    [[42,66],[47,62],[54,59],[61,59],[65,61],[68,62],[68,63],[67,62]],
    [[42,66],[47,60],[54,54],[60,51],[64,50],[67,49],[67,50],[66,49]],
    [[42,66],[47,60],[52,55],[56,50],[58,49],[60,48],[60,49],[59,48]],
  ];
  atlas('offer',80,80,8,3,(i,r)=>({
    width:80,height:80,
    data:dog(['hold0',{stable:true,offer:offers[r][i],turn:Math.min(i,4),look:2,
      blink:i===6,smile:i===7,head:[1,1,0,-1,-1,-2,0,-1][i],ear:i>2?-2:0,wag:[0,1,2,1,0,-1,1,2][i]}],false),
  }));

  // Server item IDs from scripts/enum/item.lua. Greens and wildgrass are the default.
  const food={4389:1,5607:1,5608:1,2203:2,2204:2,2205:2,2197:3,2568:4,2569:4,2206:3,2345:3,
    2207:4,2346:4,2208:4,2209:4,2210:4,2211:4};
  atlas('snack',20,20,3,5,(piece,kind)=>{
    const a=canvas(20,20),{poly,oval,line,box,pixel}=a;
    const x=piece*3;
    if(kind===0){
      for(const [bx,by,c] of [[7,2,'6bba38'],[14,3,'b6d433'],[18,7,'6ec945']]){
        const u=bx-x,v=by+x;
        poly(ink,4,16,u-5,v+2,u-3,v,u,v,u+1,v+4,7,17);
        poly('327343',5,15,u-4,v+2,u-2,v+1,u,v+1,u,v+4,6,16);
        line(c,5,14,u-3,v+3,u-1,v+1,u,v+3);
        line('d0eb5b',5,15,u-2,v+3);
      }
      line('ffebb2',4,17,9,14);
    }else if(kind===1){
      poly(ink,1,13,0,8,4,9,4,5,6,6,8,12,6,17,2,18);
      line('74be43',2,10,5,13,5,7);line('c0e654',3,16,6,12);
      poly(ink,4,11,18-x,3+x,18-x,7+x,10,17,6,16);
      poly('be462b',5,11,17-x,5+x,17-x,7+x,10,16,6,15);
      poly('ff8823',5,11,17-x,5+x,9,15,6,14);
      line('ffe885',6,11,16-x,5+x);line('ad412b',9,13,11,14);
    }else if(kind===2){
      for(const [col,r] of [[ink,2.5],['df5366',1.6],['ffb395',.8]]){
        for(let i=0;i<13-x;i++) oval(col,5+i,11+Math.round(2*Math.cos(i*.76)),r,r);
      }
      pixel(5,12,ivory);
    }else{
      if(kind===3){
        box(ink,8,2,13,10);box('d9fff6',9,3,12,10);
        box(ink,7,2,14,5);box('cd8543',8,3,13,4);
        oval(ink,11,12,6,5); oval('c4f2e8',11,12,5,4);
        oval('415bbe',11,13+piece,4,3-piece);line('81e4fe',9,12+piece,13,12+piece);
        line('ffffff',8,10,9,9);
      }else{
        oval(ink,10,11,8,4);oval('638a41',10,10,7,4-piece);
        oval('ffb847',12,9+piece,4,3-piece);line('c4dd55',5,10,8,8+piece,11,10);
        poly(ink,1,10,19,10,15,16,6,16);poly('7681a4',3,11,17,11,14,15,7,15);
        line(ivory,4,11,15,11);line('80d0d4',6,13,14,13);
      }
    }
    return a;
  });
  atlas('shade',64,10,2,1,i=>{
    const a=canvas(64,10);
    a.oval('ad7351',32,5,i?18:31,4.3);
    a.oval('875343',32,5,i?12:23,3);
    return a;
  });
  // Warm wick, rising flecks of chaff and loose petals on the trail.
  atlas('light',12,12,8,1,i=>{
    const a=canvas(12,12), {line,pixel,oval}=a;
    if(i<3) {
      const tip=[4,2,3][i];
      oval('ffd24c',6,7,2,3);
      line('fff3a8',5,8,6,tip,7,7);
      line('ffffff',6,8,6,5);
      pixel(7,tip-1,'fff2c4');
    } else if(i<6){
      oval('ffe392',6,6,i-3,i===5?1:0);pixel(6,6,'fffbd3');
    } else {
      const d=i===6?1:-1;
      line('cb5270',4,7+d,6,7,7,7-d);
      line('ff96a4',4,6+d,6,6,8,6-d);
      line('ffe0c8',5,5+d,7,5);
    }
    return a;
  });
  atlas('glint',16,16,8,1,i=>{
    const a=canvas(16,16),{line,oval,pixel}=a;
    if(i<4) {
      const r=[1,2,4,6][i];
      oval('ffa34d',8,8,r*.52,r*.51);
      line('ffe277',8,8-r,8,8+r); line('ffe277',8-r,8,8+r,8);
      oval('fffedc',8,8,r*.39,r*.39);
    }else if(i<6){
      const d=i===4?3:1;
      for(const sign of [-1,1]){
        oval('602946',8+sign*d,6,d,3);oval('ff7046',8+sign*d,6,d*.72,2);
        oval('ffd24c',8+sign*2,9,1.4,1.7);
        pixel(8+sign*d,5,ivory);
      }
      line(ink,8,6,8,10);
    }else{
      for(const [x,y,r] of [[4,8,2.3],[9,6,3.2],[12,9,2.5]]) {
        oval('ffe3a1',x,y,i===6?r:r/2,i===6?r*.77:r*.45);
        pixel(x,y-1,ivory);
      }
    }
    return a;
  });
  const fps=12, clips={};
  const draw=(name,i,x,y)=>[name,i,Math.round(x),Math.round(y)];
  const still=draw('stall',0,0,0);
  const pet=i=>draw('biscuit',i,29,24);
  const basket=(n=0,x=0)=>draw('basket',0,46+x,76-n);
  const bird=(i,x=0,y=0)=>draw('bird',i,92+x,5+y);
  const heart=(x,y)=>draw('heart',0,x,y);
  const glint=(i,x,y)=>draw('glint',i,x-8,y-8);
  const sparkle=(t,x,y)=>glint([0,1,2,3,2,1,0][t%7],x,y);
  // An occasional ear flick, an answering chirp, dust in the sunlight.
  clips.idle=frames(84,i=>{
    const hello=i>=52&&i<64;
    const f=[still,pet(hello?3:[18,19,43].includes(i)?2:i%16<8?0:1),
      basket(hello?Math.round(2*Math.sin(Math.PI*(i-52)/12)):0),
      bird(hello?3:[14,15,38].includes(i)?2:i%18<9?0:1)];
    // A butterfly descends through the open doorway, settles by the
    // clover and slips behind the hay. Keep it behind the bird and keeper.
    if(i>=8 && i<51){
      const t=(i-8)/42;
      const x=58+35*Math.sin(t*Math.PI),y=60-34*Math.sin(t*Math.PI)+4*Math.sin(t*13);
      f.splice(1,0,glint(4+((i>>1)%2),x,y));
    }
    if(i>=35 && i<42)f.push(sparkle(i-35,102,5));
    if(i<7)f.push(sparkle(i,179,76));
    if(i>=27&&i<34) f.push(sparkle(i-27,18,29));
    if(i>=52&&i<64) f.push(heart(84,62-(i-52)*1.35));
    if(i>65&&i<73)f.push(sparkle(i-66,110,27));
    return f;
  });
  clips.watch=frames(30,i=>{
    const lift=Math.sin(i*Math.PI/30)*5;
    const a=[still,pet(i<4?1:i<25?3:0),basket(lift),bird(i<7?1:i<10?2:i<25?3:0)];
    if(i>=6&&i<25) a.push(heart(88+Math.sin(i*.34)*3,64-(i-6)*1.7));
    if(i>13&&i<21) a.push(sparkle(i-14,80,43));
    return a;
  });
  // Confirmed orders arrive in the basket on both clients. Keep delivery separate from eating.
  clips.delivery=frames(36,i=>{
    const t=Math.min(1,i/18), x=8+44*t, y=55+12*t-29*Math.sin(Math.PI*t);
    const lift=i<18?0:4*Math.sin(Math.PI*(i-18)/18);
    const f=[still,i<18?pet(i<8?1:0):draw('joy',Math.floor(i/2)%4,29,24),
      bird(i<12?1:i<24?3:0)];
    if(i<22)f.push(draw('snack',0,x,y+Math.max(0,i-18)*2));
    f.push(basket(lift));
    if(i>=12&&i<31)f.push(sparkle(i,42,70),sparkle(i+2,80,64));
    if(i>=20&&i<33)f.push(heart(82,56-(i-20)*1.6));
    return f;
  });
  clips.cheer=frames(30,i=>{
    const a=[still,draw('joy',Math.floor(i/2)%4,29,24),basket(-5,-9),bird(i<6?1:i<24?3:0)];
    if(i>6&&i<26)a.push(heart(80,60-(i-6)*1.8),sparkle(i,95,43),sparkle(i+2,25,35));
    return a;
  });
  for(let age=0;age<3;age++) {
    clips['feed'+age]=frames(48,i=>{
      const k=i<5?0:i<15?Math.floor((i-4)/2):i<27?(i===20||i===21?6:5):
        i<31?7:i<41?Math.max(0,5-Math.floor((i-30)/2)):0;
      const slide=Math.min(1,i/8,(47-i)/8);
      const f=[still,i<2||i>44?pet(1):draw('offer',age*8+k,29,24),basket(-4*slide,-13*slide)];
      const [u,v]=offers[age][k], x=u+29,y=v+24;
      // Pick up the portion from the basket, offer it, then take two bites.
      if(i>=4&&i<27)f.push(draw('snack',i<19?0:i<24?1:2,x-5+(i>=24?3:i>=19?1:0),y-16));
      const dip=i<10?-1:i<18?Math.floor((i-10)/2):
        i<29?[3,4,4,5,5,3,3,4,4,5,5][i-18]:i<37?3-Math.floor((i-29)/2):-1;
      f.push(dip<0?bird(i>=37&&i<45?3:0):draw('bite',dip,92,5));
      if(i>=19&&i<26) f.push(sparkle(i-19,x+13,y-21));
      if(i>=27&&i<34) f.push(sparkle(i-27,x+5,y-15));
      if(i>=31&&i<46) f.push(heart(85+2*Math.sin(i*.48),61-1.65*(i-31)));
      return f;
    });
  }
  clips.walk=frames(84,i=>{
    const f=[];
    // Repeat across the seam. Both clients clip to the same viewport.
    function scroll(name,x,y){
      const at=Math.round(x+256)%256;
      if(at>0)f.push(draw(name,0,at-256,y));
      if(at<200)f.push(draw(name,0,at,y));
    }
    scroll('horizon',-26+i*.45,0);
    scroll('path',i*5,0);
    const dogX=15+Math.round(6*Math.cos(i*.092));
    const birdX=95+Math.round(6*Math.sin(i*.093));
    f.push(draw('shade',0,dogX+8,97),draw('shadow',0,birdX+11,98));
    if(i%8<4) f.push(glint(i%8<2?6:7,dogX+60+i%8*2,99-i%8));
    f.push(draw('trot',i%8,dogX,23),draw('step',i%8,birdX,4-[0,1,2,1][i%4]));
    f.push(glint(4+(i>>1)%2,88+18*Math.sin(i/14),35+7*Math.cos(i/6)+2*Math.sin(i/2)));
    if(i>62&&i<79)f.push(heart(75+2*Math.sin(i*.38),60-(i-63)*1.7));
    for(const n of [0,1,2]){
      const t=(i+28*n)%84;
      const petal=draw('light',6+(t>>2)%2,3*t-24+8*Math.sin(t*.26),11+t*1.23+6*Math.sin(t*.17));
      if(petal[2]>-12 && petal[2]<200 && petal[3]<116)f.push(petal);
    }
    scroll('verge',i*9,100);
    return f;
  });
  require('./stable_visits.cjs')({canvas,atlas,clips,frames,draw,glint,sparkle,still,heart,bird,pet,dog,adult,plumage,tiles});
  for(const [clip,frames] of Object.entries(clips)) {
    if(['walk','compete','retire','giveup','giveupEgg'].includes(clip))continue;
    frames.forEach((f,i)=>{
      const flame=[0,1,1,2,1,0,2];
      const glow=[draw('light',flame[Math.floor(i/3)%7],15,22),
        draw('light',flame[(Math.floor(i/4)+3)%7],172,22)];
      for(let n=0;n<4;n++){
        const t=(i+21*n)%84;
        if(t<56)glow.push(draw('light',3+Math.round(2*Math.sin(Math.PI*t/56)),
          48+n*26+6*Math.sin((t+6*n)*.16),80-t*.98));
      }
      f.splice(1,0,...glow);
    });
  }

  const target=kit && path.join(kit,'addons-src','chocobo');
  function write(dest,bytes) {
    const b=Buffer.from(bytes);
    if(check) {
      const old=fs.readFileSync(dest);
      assert(dest.endsWith('.png')? PNG.sync.read(old).data.equals(PNG.sync.read(b).data) :
        old.toString('utf8').replace(/\r\n/g,'\n')===b.toString('utf8'),'Rebuild '+dest);
    }else fs.writeFileSync(dest,b);
  }
  const sheets={};
  const pow=n=>2**Math.ceil(Math.log2(n));
  for(const [name,[cols,rows]] of Object.entries(cells)){
    const t=tiles[name], zoom=t.width>=256||t.height>=300?2:3;
    const w=pow(t.width*zoom),h=pow(t.height*zoom);
    assert(w<=2048&&h<=2048,name);
    sheets[name]=[t.width/cols,t.height/rows,cols,rows,w,h,zoom];
    if(target){
      const tex=canvas(w,h);
      tex.paste(t,0,0,0,0,t.width,t.height,zoom);
      write(path.join(target,'assets',name+'.png'),PNG.sync.write(tex));
    }
  }
  const actions={
    buy:'delivery',watch:'watch',walk:'walk',plan:'cheer',report:'cheer',feed:'feed',special:'feed',force:'feed',meal:'feed',forcemeal:'feed',
    story:'story',scold:'scold',compete:'compete',ticket:'cheer',date:'breed',claim:'egg',egg:'egg',
    name:'name',card:'name',quest:'whistle',register:'register',receive:'register',replace:'register',
    refill:'register',retire:'retire',giveup:'giveup',collect:'cheer',white:'hanky',owner:'lost',finish:'reunion',
  };
  const table={fps,food,sheets,traits,actions,clips};
  const app=path.resolve(dir,'../../src/stable');
  write(path.join(app,'motion.json'),JSON.stringify(table)+'\n');
  if(target) {
    function lua(obj) {
      if(Array.isArray(obj))return '{'+obj.map(lua).join(',')+'}';
      if(typeof obj==='object')return '{\n'+Object.entries(obj).map(([k,v])=>
        '  '+(/^\d+$/.test(k)?'['+k+']':k)+' = '+lua(v)+',').join('\n')+'\n}';
      return JSON.stringify(obj);
    }
    write(path.join(target,'motion.lua'),'-- Generated by xifo-app/art/make_stable.cjs --kit. All positions are in screen pixels.\nreturn '+lua(table)+'\n');
  }
};
