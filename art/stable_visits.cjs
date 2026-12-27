// Additional stable visits. All stages play the same prepared cues on mobile,
// web and in the game. Props never stand in for game rewards or results.
'use strict';
module.exports = function visits({canvas,atlas,clips,frames,draw,glint,sparkle,still,
  heart,bird,pet,dog,adult,plumage,tiles}) {
  const ink='28192f', white='fffde7', paper='fff0bf', gold='ffcf4a', brass='c6782a';
  const red='d6324b', ruby='912846', blue='3e65b2', teal='53d7ca', sky='91e6ff';
  const sin=Math.sin, pi=Math.PI;
  const book=(i,x=33,y=76)=>draw('tales',i,x,y);
  const icon=(i,x,y)=>draw('visions',i,x-16,y-16);
  const guide=(i,x=29,y=24)=>draw('guide',i,x,y);
  const joy=i=>draw('joy',(i>>1)%4,29,24);
  const phase=(i,a,b)=>Math.max(0,Math.min(1,(i-a)/(b-a)));

  // The journal opens from one spine. Four more frames write and seal a name.
  atlas('tales',56,30,6,2,(col,row)=>{
    const i=row*6+col;
    const a=canvas(56,30),{poly,line,box,oval,pixel}=a;
    if(i===11) {
      // A checkered pennant for the finish line.
      line(ink,5,29,5,1,7,1,7,29);
      line(gold,6,28,6,1); oval(ink,6,3,3,3); oval(gold,6,3,2,2);
      for(let x=0;x<8;x++) {
        const y=5+Math.round(2*sin(x*.9));
        box(ink,8+x*4,y-1,11+x*4,y+16);
        for(let j=0;j<4;j++) box((x+j)%2?ink:white,8+x*4,y+j*4,11+x*4,y+j*4+3);
      }
      return a;
    }
    if(i===10) {
      // Ruby velvet with gold tassels.
      for(const x of [6,48]) {
        box(ink,x-2,17,x+2,26); box(gold,x-1,18,x+1,25);
        box(brass,x,22,x+1,24); pixel(x,20,white);
      }
      poly(ink,4,8,9,5,46,5,51,8,51,17,44,23,10,23,4,17);
      poly(ruby,5,9,9,6,46,6,50,9,50,17,44,22,10,22,5,17);
      oval(red,28,12,22,6); oval('fa6971',28,11,19,4);
      line(gold,5,14,10,18,45,18,50,14); line('ffa52a',11,20,44,20);
      return a;
    }
    if(i===0){
      box(ink,10,1,45,24); box(ruby,11,2,44,23);
      box(red,15,3,43,22); box(ink,11,24,45,27); box(paper,13,24,44,26);
      line(gold,17,21,17,4,41,4,41,21,17,21);
      poly(gold,29,5,31,10,37,12,31,14,29,20,27,14,21,12,27,10);
      oval('fffab4',29,12,2,3);
      return a;
    }
    for(const d of [-1,1]){
      const x=28+d*(i===1?13:25);
      poly(ink,28,5,x,0,x,23,28,29);
      poly(i<5?red:blue,28,6,x-d,1,x-d,22,28,28);
      poly('d49951',28,7,x-2*d,1,x-2*d,20,28,26);
      poly(paper,28,7,x-3*d,2,x-3*d,18,28,24);
      line(white,x-3*d,17,x-3*d,2,28,7);
      line('fff7c7',x-3*d,20,28,25);
      line(brass,28,7,28,24);
      if(i===1) continue;
      const l=28+4*d;
      if(d<0 && i<5) {
        oval(i<4?'61b3cc':'997fd5',17,13,7,6);
        poly(i<4?'297967':'472b7e',11,16,16,9,19,15,22,12,23,17);
        oval(gold,20,10,2,2);
      } else {
        line(i<5?red:blue,l,10,l+11*d,7);
        if(i<5 || d<0){
          for(let j=0;j<3;j++)line('bd7950',l,13+j*3,l+(12-j)*d,10+j*3);
        } else if(i>=6) {
          line('47294a',33,17,36,12,37,16);
          if(i>=7)line('47294a',37,16,39,13,40,15,43,12,43,15);
          if(i>=8)line('47294a',43,15,45,11,46,14,48,12);
        }
      }
    }
    if(i===3) {
      poly(brass,28,7,37,0,37,17,28,24);
      poly(white,28,7,36,1,36,16,28,23);
      for(let j=0;j<3;j++)line('eebe82',30,9+j*4,34,6+j*4);
    }
    if(i===9) {
      poly(ruby,40,18,47,18,48,26,44,24,41,27);
      oval(ink,44,18,4.7,4.7); oval(red,44,18,4,4);
      line(gold,42,18,44,20,46,16);
    }
    // Paws curl around both covers.
    for(const x of i===1?[16,40]:[7,49]){
      oval(ink,x,17,5.1,4.5); oval('a45835',x,17,4,3.5);
      oval('eea65d',x,16,4,2.8); box('ffca81',x-2,15,x+1,16);
      pixel(x-2,18,'cc7944'); pixel(x+1,18,'cc7944');
    }
    return a;
  });

  // Small illustrations springing from the book and tools held in Biscuit's paw.
  atlas('visions',32,32,8,2,(col,row)=>{
    const i=row*8+col;
    const a=canvas(32,32),{poly,line,box,oval,pixel}=a;
    if(i===0) {
      oval('6bc4e4',16,25,14,4); oval(white,16,24,13,3);
      for(const [x,y] of [[16,11],[8,16],[24,16]]){
        box(ink,x-4,y,x+4,24); box('9a87c9',x-3,y,x+3,23);
        box(paper,x-3,y,x,23); box(ink,x-1,y+2,x,y+5);
        poly(ink,x-5,y,x,y-8,x+5,y); poly(red,x-4,y-1,x,y-6,x+4,y-1);
        line('ff9975',x-4,y-1,x,y-6);
      }
      box(ink,14,20,18,24); oval(ink,16,20,2,2); box(gold,16,21,17,24);
      box('ff6494',17,2,22,3);
    } else if(i===1) {
      // Crescent and a shooting star.
      poly(ink,17,2,14,7,13,13,17,19,23,21,30,18,28,24,22,28,11,28,5,23,3,14,6,7,11,3);
      poly(gold,15,3,12,9,12,14,16,20,23,22,28,20,27,23,22,27,11,27,6,22,4,14,7,7,11,4);
      line(white,7,18,6,12,10,6,13,5);
      poly('fff49d',24,2,26,7,31,9,26,11,24,16,22,11,17,9,22,7);
      oval(white,24,9,2,2);
    } else if(i===2) {
      // A winged dragon from the pages of the storybook.
      poly(ink,4,10,10,9,15,4,15,13,18,17,25,5,31,4,29,11,25,14,28,14,24,19,20,19,
        24,22,28,21,30,17,31,23,27,28,17,28,11,24,10,18,2,18,1,14);
      poly('12758b',5,11,10,10,14,6,14,14,19,18,24,9,29,6,28,10,22,15,26,15,23,18,18,19,
        24,24,29,22,27,26,18,27,12,23,11,17,3,17,2,14);
      oval(teal,9,14,6,4); oval(sky,6,15,4,2); oval(ink,10,13,2,2); pixel(9,12,white);
      line(teal,12,16,16,21,22,24,26,24); line(paper,12,19,13,22,18,25);
      line(white,19,17,26,8,29,6); line(sky,20,17,24,15);
    } else if(i===3) {
      // Swan quill. The nib is at x2 y30.
      poly(ink,1,31,10,17,11,11,18,4,29,1,27,9,22,13,25,13,18,19,12,20);
      poly('628ed5',6,25,12,11,18,5,28,2,26,8,19,14,23,14,18,18,11,19);
      poly(white,9,21,13,11,19,5,28,2,21,8,16,14);
      line(sky,12,19,22,11); line(brass,3,29,14,16,24,6);
      line(gold,4,27,13,17); line(white,6,24,11,19);
    } else if(i===4) {
      poly(ink,4,6,9,2,23,2,28,6,28,20,23,24,12,24,5,30,6,22,3,20);
      poly(paper,5,6,9,3,23,3,27,6,27,20,23,23,11,23,7,27,7,21,4,19);
      box(red,14,6,18,9); box(red,15,8,17,15); oval(red,16,19,2,2);
      line('ff9171',15,7,15,11);
    } else if(i===5) {
      // White handkerchief, blue embroidery and a tiny stitched heart.
      poly(ink,3,8,11,3,27,5,29,22,18,28,2,24);
      poly('a5b9d8',4,9,11,4,26,6,28,21,18,27,3,23);
      poly('f7fcff',4,9,11,4,26,6,19,10,19,25,4,22);
      line('9ad8ea',6,10,5,20,18,23,27,19);
      line(white,11,6,25,6,19,10,18,24);
      line('6998cd',4,9,19,11,23,8);
      poly(red,12,15,10,13,8,14,8,16,12,19,16,15,15,13,13,13);
      pixel(10,14,'ffe1da');
    } else if(i===6) {
      const x=14;
      poly(ink,x,3,x+6,14,x+6,19,x+3,22,x-3,22,x-6,19,x-6,14);
      poly(blue,x,5,x+5,14,x+5,19,x+2,21,x-3,21,x-5,18,x-5,14);
      oval(sky,x-1,15,4,5); line(white,x-3,16,x-2,12);
    } else if(i===7) {
      poly(ink,14,16,19,14,31,26,26,31);
      poly('8d4636',16,16,19,15,30,26,26,29);
      line(gold,21,19,28,26);
      for(const [c,r] of [[ink,11.6],[brass,10.5],[gold,9.5],[ink,8.5],[blue,7.5],[sky,6.5]]) oval(c,12,12,r,r);
      line(white,7,12,8,9,12,7); line(white,8,15,14,9);
      const mirrored=canvas(32,32);
      for(let x=0;x<32;x++)mirrored.paste(a,31-x,0,x,0,1,32);
      return mirrored;
    } else if(i===8) {
      // A small keepsake, tied with a crimson ribbon.
      poly(ink,4,12,13,7,26,10,28,22,18,27,5,24);
      poly(blue,5,13,14,9,25,11,27,21,18,26,6,23);
      poly(sky,5,13,14,8,26,11,17,16);
      line(ink,6,14,17,17,26,12); line(ink,17,17,18,25);
      poly(ruby,9,11,12,9,23,12,24,22,21,23,20,14);
      line(red,14,10,9,7,6,9,8,12,15,10,18,5,23,6,21,10,16,10);
      oval(gold,15,10,3.2,2.6); pixel(14,9,white);
    } else if(i===9) {
      // Brass whistle with a turquoise setting and a braided red cord.
      line(ruby,12,9,9,4,4,4,1,9,2,16,7,23,6,28);
      line('ff6360',12,10,8,5,4,5,2,10,3,15,8,23,7,28);
      poly(ink,8,11,29,7,30,13,23,17,21,24,16,27,8,25,5,20,5,15);
      poly(brass,9,12,28,8,29,12,22,16,20,23,16,26,9,24,6,20,6,15);
      poly(gold,9,12,28,8,28,11,20,15,16,23,10,23,7,18);
      line(white,10,13,27,9); line(ink,19,12,22,11);
      oval(ink,14,19,6,6); oval(gold,14,19,5,5); oval('167b89',14,19,3.6,3.6);
      oval(teal,13,18,2,2); pixel(12,17,white); line(white,9,18,11,15,14,14);
    } else if(i===10) {
      // Gold rosette and two ribbons.
      poly(ink,9,13,23,13,27,29,20,26,17,30,14,25,5,29);
      poly(red,10,14,22,14,25,27,20,24,17,28,14,23,7,27);
      oval(ink,16,12,10,10); oval(brass,16,12,9,9); oval(gold,16,11,8,8);
      poly('fff6ac',16,4,18,9,23,11,18,13,16,18,14,13,9,11,14,9);
    } else if(i===11) {
      // Small paper note.
      line(ink,8,22,8,9,24,5,24,18); line(ink,9,22,9,10,23,7,23,18);
      line(gold,10,22,10,11,22,8,22,17); line(paper,9,9,23,6);
      for(const [x,y] of [[7,22],[20,18]]) {
        oval(ink,x,y,5,4); oval(gold,x,y,4,3); oval(white,x-1,y-1,2,1.2);
      }
    } else if(i===12) {
      oval(ink,16,17,10,14); oval('ea9451',16,17,9,13);
      oval(paper,15,16,8,12); oval(white,13,13,4,6);
      for(const [x,y] of [[11,10],[20,8],[18,23],[9,21],[21,16]]) oval('e48639',x,y,2,2);
    } else if(i===13) {
      for(let j=0;j<16;j++){
        const x=2+(j*13)%29,y=20+(j*5)%10;
        line('813b26',x-3,y+1,x+2,y-4,x+4,y);
        line(j%2?'ec8f34':'ffcd5c',x-3,y,x+1,y-5,x+4,y-1);
      }
    } else {
      // Floral confetti and the feather that drifts after a retired bird.
      const c=i===14?'ff8091':'ffd554';
      poly(ink,4,17,11,8,24,5,29,8,25,16,18,20,14,18,10,22,5,21);
      poly(c,5,17,12,9,24,6,28,9,23,15,18,19,14,17,10,21,6,20);
      line(paper,1,26,11,17,23,10); line(white,13,12,18,10);
    }
    return a;
  });

  // Reading, a raised paw, an outstretched paw, then a slow goodbye wave.
  atlas('guide',80,80,4,3,(col,row)=>{
    const i=row*4+col;
    const opts={stable:true,look:i>=8?2:1,turn:i>=8?2:1,ear:col-2,
      wag:[-1,1,2,0][col],head:[0,1,0,-1][col]};
    if(row===0) {
      opts.hands=-2;
      opts.blink=i===2;
      opts.mouth=i===1?'o':undefined;
      if(i===3) opts.smile=true;
    } else {
      opts.offer=[[56,53],[60,45],[63,48],[61,42],[56,57],[59,50],[57,43],[61,48]][i-4];
      if(i===4 || i===5) opts.mouth='o';
      if(i===7 || i===11) opts.smile=true;
      if(i===10) opts.blink=true;
    }
    const a=canvas(80,80);
    a.paste({width:row?80:64,height:80,data:dog([i===0?'talk1':'hold0',opts],false)},0,0);
    if(i>=4&&i<6){
      const [x,y]=opts.offer;
      for(const dx of [-3,0,3])a.oval('974439',x+dx,y-2,1,1.3);
      a.oval('c86b55',x,y+1,2.4,1.8);
    }
    if(i>=8){
      // The raised paw faces the road.
      const mirrored=canvas(80,80);
      for(let x=0;x<80;x++)mirrored.paste(a,79-x,0,x,0,1,80);
      return mirrored;
    }
    return a;
  });

  atlas('court',84,102,4,5,(i,c)=>{
    const a=canvas(84,102), facing=adult(plumage[c],i);
    for(let x=0;x<84;x++)a.paste(facing,83-x,0,x,0,1,102);
    return a;
  });

  // The walking trail seen at sunset, with a coral sky and violet foothills.
  atlas('sunset',200,116,1,1,()=>{
    const a=canvas(200,116),{box,oval,line,pixel}=a;
    a.paste(tiles.horizon,0,0);
    const swap={
      '559dce':'685190','60b1d7':'985888','6cc5df':'c96688','83d4e2':'ec7d73',
      'a3e1e1':'f99068','c0e8db':'ffad70','f4e8bf':'ffcf84','8fd4df':'ef7c69',
      'a6deda':'f48c6c','c2e6d2':'ffab71','ffe3a6':'ffcf72','fffcd8':'ffefac',
      'bbe2df':'ca6279','ffe7bf':'f68972','fff7d5':'ffb17d','fff8da':'ffb780',
      'ffedca':'ff9475','fffcda':'ffdf88','fff2cf':'f88170','dbede0':'ca6481',
      '98b5ce':'936699','abcbd3':'bc7197','c1dcd7':'ef9093','fff0d0':'ffcdc3',
      '729cb1':'574880','85b6bc':'785585','568c9b':'4f3a68','518e97':'40375e',
      '6fa9a4':'624873','94be87':'b97572','67a59c':'a96774','65b2be':'bf6877',
      '91d4ce':'ffad80','8cd6d6':'e68983','baebd1':'ffd47f','f6f4cd':'fff190',
    };
    for(let y=0;y<116;y++)for(let x=0;x<200;x++){
      const p=(y*200+x)*4, c=a.data.toString('hex',p,p+3);
      if(swap[c])pixel(x,y,swap[c]);
    }
    for(const [x,y] of [[19,8],[42,5],[81,11],[131,7],[185,10],[180,17]]){
      line(paper,x-1,y,x+1,y); line(white,x,y-1,x,y+1);
    }
    // Sunset edge lighting across the path and leaves.
    for(let y=0;y<116;y++)for(let x=0;x<200;x++){
      const p=(y*256+x)*4, src=tiles.path.data;
      if(!src[p+3])continue;
      const t=(src[p]*3+src[p+1]*5+src[p+2]*2)/10;
      const colors=y<89?['342849','4e375f','774060','a75465','d66d65','ffb361']:
        ['682e4e','8b3f51','b85554','dd725c','f89567','ffbe75'];
      pixel(x,y,colors[Math.min(5,Math.floor(t/42))]);
    }
    for(let y=0;y<16;y++)for(let x=0;x<200;x++){
      const p=(y*256+x)*4, src=tiles.verge.data;
      if(src[p+3])pixel(x,y+100,src[p]>200?'fa9075':src[p+1]>160?'853e63':'392947');
    }
    return a;
  });

  const shine=sparkle;
  const nod=(i,start)=>{
    const t=i-start;
    if(t<0 || t>=16)return bird(i%15<8?0:1);
    return draw('bite',[0,1,2,3,3,2,1,0][t>>1],92,5);
  };
  const petals=(f,i)=>{
    for(let n=0;n<4;n++) {
      const j=(i+n*14)%56;
      f.push(draw('light',6+((j>>2)%2),18+n*44+9*sin(j*.26),j*2-8));
    }
  };

  clips.story=frames(60,i=>{
    const f=[still,guide(i<4?0:i>52?3:i%14===0?2:(i>>2)%2),bird(i<9?1:i>46?3:i%17<2?2:0)];
    const page=i<4?0:i<7?1:i<23?2:i<27?3:i<51?4:i<55?1:0;
    f.push(book(page,33,76-3*sin(i*pi/59)));
    // The story unfolds as the pages turn.
    for(let j=0;j<3;j++) {
      const u=i-6-12*j;
      if(u<0||u>=22)continue;
      const x=99-38*phase(u,7,15)+3*sin(u*.32+j),y=79-60*phase(u,0,14)-2*sin(u*.58);
      f.push(icon(j,x,y),shine(u,x-13,y+9),shine(u+2,x+11,y-8));
    }
    if(i>46&&i<58)f.push(heart(86,63-(i-47)*2));
    return f;
  });

  clips.scold=frames(36,i=>{
    const f=[still,i<4?pet(0):i<22?guide(4+((i>>2)%2)):pet(i<28?2:3),
      i<26?nod(i,9):bird(3)];
    if(i>=4&&i<21)f.push(icon(4,73,26+sin(i*.8)));
    if(i>=11&&i<21)f.push(icon(6,151,21+i-11));
    if(i>23)f.push(heart(87,62-(i-24)*2));
    return f;
  });

  clips.compete=frames(72,i=>{
    const f=[];
    function scroll(key,at,y){
      const x=Math.round(at+256)%256;
      if(x>0)f.push(draw(key,0,x-256,y));
      if(x<200)f.push(draw(key,0,x,y));
    }
    const at=i*6;
    scroll('horizon',-34+i*.68,0);
    scroll('path',at,0);
    const x=10+10*sin(i*.095),u=101+9*sin(i*.11+2);
    const flag=(at+96)%240-47;
    if(flag<200)f.push(draw('tales',11,flag,55));
    f.push(draw('shade',0,x+11,96),draw('shadow',0,u+11,99));
    for(const [a,b] of [[x+72,95],[u+71,102]]) {
      const q=i%6;
      f.push(glint(q<3?6:7,a+2*q,b-q));
    }
    const step=Math.floor(i*1.25);
    f.push(draw('rival',(step+4)%8,x,2-[0,1,2,1][step%4]),
      draw('step',step%8,u,5-[0,2,3,1][step%4]));
    scroll('verge',at*1.6,100);
    return f;
  });

  clips.breed=frames(54,i=>{
    const a=Math.sin(i*pi/53), hug=i>=14&&i<38;
    const f=[still,draw('partner',hug?3:i%16<8?0:1,6+9*a,5),
      draw('grown',hug?3:i%18<9?1:0,110-9*a,5)];
    petals(f,i);
    for(let j=0;j<3;j++){
      const t=i-6-10*j;
      if(t>=0&&t<24)f.push(heart(94+6*sin(t*.28+j),59-2.3*t));
    }
    if(hug)f.push(shine(i,89,40),shine(i+3,110,35));
    return f;
  });

  clips.egg=frames(48,i=>{
    const y=12+71*phase(i,1,19)**2;
    const f=[still,i>19&&i<39?joy(i):pet(i<8?1:3),draw('nest',i<18?0:i<28?4+[1,2,0][i%3]:4,92,5)];
    if(i<18)f.push(icon(12,134+4*sin(i*.42),y));
    if(i<30)for(const [x,v] of [[115,0],[154,3]])f.push(shine(i+v,x,Math.min(84,y+4*sin(i*.5+v))));
    if(i>=19&&i<42)f.push(heart(128+3*sin(i*.46),54-(i-19)*1.65));
    return f;
  });

  clips.name=frames(48,i=>{
    const f=[still,guide(i<30?(i>>2)%2:3),bird(i>26?3:0)];
    f.push(book(i<3?0:i<6?1:i<11?5:i<16?6:i<21?7:i<29?8:9));
    if(i>=6&&i<29) {
      const x=65+16*phase(i,6,24),y=90+2*sin(i*1.6)-14*phase(i,24,29);
      f.push(icon(3,x+14,y-14),shine(i,x,y));
    }
    if(i>=29)f.push(heart(86,69-(i-29)*2),shine(i,78,92));
    return f;
  });

  clips.whistle=frames(60,i=>{
    const pose=i<29?nod(i,12):bird(3);
    pose[2]+=14;
    const f=[still,guide(i<29?4+((i>>2)%2):i<47?6:7),pose];
    const x=99+2*sin(i*.38);
    if(i>=14&&i<43)f.push(icon(8,106,95-41*phase(i,19,33)));
    for(let j=0;j<3;j++)f.push(icon(13,90+j*15,88+2*sin(i*.51+j)));
    if(i<29)f.push(icon(7,x,((i>>2)%2?58:66)+2*sin(i*.53)));
    if(i>23&&i<50)f.push(shine(i,91,55),shine(i+2,118,46));
    if(i>=43)f.push(icon(9,101,55-6*phase(i,43,59)),shine(i,114,41));
    return f;
  });

  clips.register=frames(42,i=>{
    const f=[still,pet(i<8?1:3),bird(i<10?1:3),book(10,33,78)];
    const u=sin(phase(i,1,41)*pi);
    const x=63+34*Math.min(1,u*2),y=85-39*u;
    f.push(icon(9,x,y));
    if(i>=7&&i<36)f.push(shine(i,x-15,y),shine(i+2,x+13,y+4),icon(11,69,39-i*.67));
    return f;
  });

  clips.hanky=frames(42,i=>{
    const f=[still,i<4?pet(0):guide(4+Math.min(3,Math.floor(i/9))),bird(i>22?3:0)];
    const x=88+21*phase(i,6,27), y=77-23*sin(pi*phase(i,0,38));
    if(i<32)f.push(icon(5,x,y),shine(i,x-9,y-9));
    if(i>=21)f.push(heart(88+sin(.28*i)*3,60-(i-21)*1.5));
    return f;
  });

  // This chick belongs to the lost-chick event, independent of the owner's bird.
  clips.lost=frames(42,i=>{
    const f=[still,guide(i%12<7?0:1),book(i<4?0:i<7?1:i===24?3:2),
      draw('chick',i%17<2?2:i%15<8?0:1,92,5)];
    if(i>=4&&i<29)f.push(icon(7,88+5*sin(i*.37),70+3*sin(i*.56)));
    if(i>22)f.push(icon(4,133,29+2*sin(i*.6)));
    return f;
  });
  clips.reunion=frames(48,i=>{
    const x=Math.max(81,161-3*i);
    const f=[still,draw('partner',i>22?3:0,5,5),draw('shade',1,x+8,98)];
    f.push(i<27?draw('chick_step',i%8,x,5-i%2):draw('chick',3,x,5));
    if(i>14)f.push(heart(90+4*sin(i*.33),70-(i-15)*1.65));
    if(i>=24)f.push(shine(i,138,54));
    return f;
  });

  function farewell(early,egg) {
    return frames(72,i=>{
      const t=Math.max(0,i-24), x=35-Math.round(t*2.5);
      const f=[draw('sunset',0,0,0)];
      if(!egg && x>-64)f.push(draw(early?'shadow':'shade',0,x+11,99));
      f.push(draw('shade',0,126,98),guide(i<7?8:[9,10,11,9][Math.floor(i/4)%4],110,24));
      if(egg) {
        // The nest stays behind. A last little glint marks the handover.
        f.push(draw('nest',i<41?4+i%2:0,35,5));
        if(i>=34&&i<49) {
          for(let n=0;n<6;n++)f.push(shine(i+n,61+6*n,81-4*((n+i)%6)));
        }
      } else if(i<24)f.push(draw(early?'bird':'grown',i<10?0:3,35,5));
      else if(x>-84)f.push(draw(early?'step':'depart',(t>>1)%8,x,5-[0,1,2,1][(t>>1)%4]));
      if(i>=7&&i<28)f.push(heart(114,65-(i-7)*2));
      if(i>=26)f.push(icon(15,83+9*sin(i*.2),39+phase(i,26,70)*49));
      if(i>=42)f.push(shine(i,97,80),shine(i+2,69,52));
      petals(f,i);
      return f;
    });
  }
  clips.retire=farewell(false,false);
  clips.giveup=farewell(true,false);
  clips.giveupEgg=farewell(true,true);
};
