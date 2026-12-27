// The valley beyond the open stable door. Three separately looping parallax strips.
// Rebuild with node art/make_stable.cjs. Keep the middle of the frame light behind the sprites.
'use strict';
module.exports = function trail({ canvas, save, dice }) {
  const W=256;
  const sky=canvas(W,116), ground=canvas(W,116), verge=canvas(W,16);

  // Wrap whole strokes and clusters, including anything straddling the seam.
  function wrap(art) {
    const shift=(x,p)=>p.map((a,i)=>i%2?a:x+a);
    const copies=draw=>{
      for(const dx of [-W,0,W]) draw(dx);
    };
    return {
      box: (c,x,y,r,b)=>copies(dx=>art.box(c,x+dx,y,r+dx,b)),
      oval: (c,x,y,w,h)=>copies(dx=>art.oval(c,x+dx,y,w,h)),
      poly: (c,...p)=>copies(dx=>art.poly(c,...shift(dx,p))),
      line: (c,...p)=>copies(dx=>art.line(c,...shift(dx,p))),
      dot: (c,x,y)=>art.pixel((x+W)%W,y,c),
    };
  }

  {
    const {box,oval,poly,line,dot}=wrap(sky), rand=dice(219);
    // The pale summer sky and a low rim of peach-tinted clouds.
    for(const [y,c] of [[0,'559dce'],[7,'60b1d7'],[14,'6cc5df'],[22,'83d4e2'],
      [29,'a3e1e1'],[35,'c0e8db'],[41,'f4e8bf']]) sky.box(c,0,y,255,115);
    for(const [r,c] of [[18,'8fd4df'],[14,'a6deda'],[11,'c2e6d2'],[9,'ffe3a6'],[8,'fffcd8']]) {
      oval(c,34,23,r,r);
    }
    for(const [x,y,s] of [[1,20,9],[19,25,5],[47,30,6],[79,17,5],[117,26,7],
      [153,15,10],[168,18,6],[206,31,8],[237,24,9]]) {
      const p=Math.floor(s/2);
      oval('bbe2df',x,y+1,3*s,2);
      oval('ffe7bf',x,y,s*2+3,3);
      oval('fff7d5',x-p,y-p,s+2,s);
      oval('fff8da',x+s,y-2,s,p+1); oval('ffedca',x-s,y-3,s,p+1);
      line('fffcda',x-3*s,y-1,x-2*s,y-1);
      line('fff6ce',x+2*s,y+1,x+3*s,y+1);
      box('ffebc4',x-s,y-1,x+s,y); box('fff2cf',x-2*s,y,x-s,y);
      box('dbede0',x-2*s,y+2,x+p,y+2);
    }
    for(const [x,y] of [[57,9],[64,7],[71,12],[193,16],[200,12]]) {
      line('557fab',x-2,y-1,x,y,x+2,y-2);
      dot('fffdeb',x,y+1);
    }

    // Far mountain ridges. Each peak has an illuminated west face and a snow cap.
    for(const [x,y,w] of [[5,39,46],[43,32,39],[81,29,48],[148,34,56],[186,22,45],[234,31,39]]) {
      const q=Math.floor(w/4);
      poly('98b5ce',x-w,58,x-q,y+9,x,y,x+q,y+8,x+w,58);
      poly('abcbd3',x-w,58,x-q,y+9,x,y,x-4,y+9,x-3,y+12,x-q,y+19);
      poly('c1dcd7',x-q-1,y+10,x,y,x+q,y+8,x+4,y+7,x+2,y+5,x-1,y+8,x-3,y+6);
      poly('fff0d0',x-8,y+7,x,y,x+6,y+5,x+1,y+3,x-2,y+6,x-3,y+4);
      line('b6d6d9',x+4,y+9,x+q,y+15);
      line('85aac5',x+8,y+11,x+q+5,y+18);
    }
    // The castle glimpsed through the stall window, high above the river.
    poly('7499b5',55,60,90,41,98,40,108,37,117,38,127,43,140,44,173,60);
    box('9a829c',92,36,137,44); box('e5be99',93,36,108,41);
    const towers=[[112,26,5],[122,32,4],[104,33,4],[96,37,3],[130,37,3],[118,36,3],[109,38,3]];
    for(const [x,y,w] of towers) {
      const peak=y-w*2-1;
      box('7e7299',x-w,y,x+w,43); box('f4c598',x-w,y+1,x,42);
      box('ffdda9',x-w,y+1,x-w+1,42); box('b69aa2',x,y+1,x+w-1,42);
      poly('925476',x-w-1,y,x,peak,x+w+1,y);
      poly('d86362',x-w-1,y,x,peak,x-1,y);
      line('ffac6a',x-w,y-1,x,peak); line('805780',x-w-1,y,x+w+1,y);
      if(w>=4) {
        line('765d85',x,peak-4,x,peak);
        box('e95761',x+1,peak-4,x+5,peak-3); dot('ee7c64',x+6,peak-3);
      }
      box('825b7a',x-2,y+2,x-2,y+4); box('826989',x+1,y+2,x+1,y+4);
      dot('ffead2',x-1,y+4);
    }
    // Terraces, a stone bridge and a thin waterfall, softened by distance.
    for(const [x,y] of [[86,42],[93,41],[103,42],[115,43],[123,40],[135,42]]) {
      box('be9ba0',x-3,y,x+4,y+4); box('f9cf9e',x-3,y,x+1,y+3);
      poly('b36273',x-4,y,x-1,y-3,x+3,y-3,x+5,y);
      line('ec8b6b',x-3,y-1,x-1,y-3,x+2,y-3); box('807a95',x,y+1,x,y+2);
    }
    poly('6589a8',53,50,79,45,90,44,117,44,135,43,166,49,183,63,51,63);
    line('8caaac',75,47,96,44,120,45,143,44);
    box('73b9c7',100,46,112,60); box('bfebdf',104,45,107,59);
    line('edf4d4',101,47,101,57); line('96dcdb',110,47,110,59);
    box('776c8a',77,45,137,48); box('dfb898',77,45,137,46);
    for(let x=81;x<=133;x+=9) {
      line('a58a96',x,46,x,52); line('d1a798',x-1,46,x-1,52);
      dot('776c8a',x+1,49); dot('776c8a',x-2,49);
    }
    for(const [x,y,w] of [[3,35,42],[36,47,36],[63,41,45],[153,43,38],[181,39,52],[214,33,42],[243,43,49]]) {
      poly('729cb1',x-w,61,x-8,y+4,x,y,x+13,y+8,x+w,61);
      poly('85b6bc',x-w,61,x-8,y+4,x,y,x-6,y+9,x+1,y+6,x-5,y+17);
    }
    for(let x=0;x<W;x+=2) {
      const y=52+Math.round(3*Math.sin(x*Math.PI/32))+rand(3);
      if(x>=98&&x<114) continue;
      oval('568c9b',x,y+3,4,6);
      poly('518e97',x-3,y+2,x,y-rand(7),x+3,y+2);
      oval('6fa9a4',x,y,2,2);
    }
    box('67a59c',0,57,255,64);
    for(let x=0;x<W;x+=3) {
      const y=58+Math.round(2*Math.cos(x*Math.PI/32));
      oval('94be87',x,y,7,2);
      if(rand(3)) box('c6d775',x,y,x+rand(6),y);
    }
    // Light spilling into the river.
    box('65b2be',0,62,255,115); box('91d4ce',0,62,255,65);
    for(let i=0;i<98;i++) {
      const x=rand(W),y=62+rand(14);
      box(i%3?'8cd6d6':'baebd1',x,y,x+rand(10),y);
      if(i%5===0) box('f6f4cd',x-3,y,x,y);
    }
    poly('73b9c7',100,54,112,54,110,57,117,58,119,59,109,61,115,64,99,64,96,62,108,59,102,58);
    line('a4dcd5',105,54,105,56,115,58,101,61,101,62,104,63);
    oval('d9f2d8',104,55,4,1);
    box('b8e5d7',108,56,111,56); box('e6f2d4',103,60,108,60);
    for(let i=0;i<17;i++) {
      const x=20+rand(25),y=62+rand(11);
      box('ffe8a1',x,y,x+rand(12),y); dot('fffde3',x,y-1);
    }
  }

  {
    const {box,oval,line,poly,dot}=wrap(ground), rand=dice(783);
    // Occasional overhanging branches drift along the top edge. No trunk crosses the sprites.
    for(const [x,h,w] of [[-3,11,31],[33,5,16],[160,5,29],[224,9,26]]) {
      oval('245470',x,-2,w,h);
      for(let n=0;n<28;n++) {
        const u=x+rand(w*2)-w;
        const v=h-Math.round(Math.abs(u-x)*h/w)+rand(5)-5;
        oval('205470',u,v,6,5);
        oval('31766e',u-1,v-1,5,5);
        oval('509659',u-1,v,4,3);
        line('98bd50',u-3,v+1,u,v+2,u+3,v);
        if(n%4===0) {
          dot('aad751',u+2,v+2);
          poly('347969',u,v+2,u-1,v+6,u-3,v+4);
          dot('82ac48',u-2,v+5);
        }
      }
    }
    // A low, irregular bank of grass and a broken split-rail fence.
    box('569984',0,77,255,115);
    for(let x=0;x<W;x+=5) {
      const y=76+Math.round(2*Math.sin(x*Math.PI/32));
      oval('478573',x,y,7,3);
      oval('76ab64',x,y+1,8,3);
      line('8dc157',x,y+2,x-2,y-4,x+1,y-1,x+2,y-3,x+2,y+1);
    }
    box('8abb54',0,78,255,90); box('c2d061',0,82,255,87);
    for(const [start,end] of [[-15,47],[102,154],[205,241]]) {
      for(const y of [69,75]) {
        box('845044',start,y,end,y+2); box('c58151',start,y,end,y+1);
        box('e9ac65',start,y,end,y); line('efa761',start+2,y+1,start+8,y+1);
      }
      for(let x=start;x<=end;x+=Math.round((end-start)/2)) {
        const y=64+rand(3);
        poly('76473f',x-2,y+2,x,y,x+3,y+1,x+3,81,x-2,81);
        box('b76b46',x-1,y+2,x+1,80); box('ea9b59',x-1,y+2,x-1,80);
        line('ffc87d',x-2,y+2,x,y,x+2,y+1);
        for(const v of [70,76]) {
          dot('ffc479',x,v); dot('754451',x,v+1);
        }
      }
    }


    for(const [x,w,h] of [[0,14,7],[47,15,9],[74,8,4],[104,10,5],[150,15,9],[189,15,8],[227,9,4]]) {
      for(let i=0;i<16;i++) {
        const u=x+rand(w*2)-w, v=77-h+Math.round(Math.abs(u-x)*h/w)+rand(5);
        oval('316b65',u,v+2,6,5);
        oval('38886b',u,v,5,4);
        oval('61a153',u-1,v-1,4,3);
        line('a8ca5b',u-4,v-1,u-2,v-3,u,v-3);
        if(i%2===0) {
          const flower=i%4?'ff9685':'fff5cc';
          box(flower,u-3,v,u-1,v); box(flower,u-2,v-1,u-2,v+1);
          dot('f99b39',u-2,v);
        }
      }
    }
    for(let i=0;i<96;i++) {
      const x=rand(W),y=80+rand(10);
      const c=['5d9954','a6c941','d7e166','e9db59'][i%4];
      line(c,x-2,y,x-4,y-3,x,y,x+1,y-2,x+2,y);
      if(i%4===0) {
        box('fff2b3',x-1,y-3,x+1,y-3); dot('eb843b',x,y-2);
      }
    }
    // Warm, worn, mostly clear trail beneath the feet.
    box('d89458',0,90,255,115); box('f4bb6d',0,93,255,108);
    for(let x=0;x<W;x+=8) {
      const y=91+rand(4);
      oval('d89458',x,y,9,3);
      oval('edaa60',x,y+1,8,2);
      box('adbd4a',x,89,x+rand(8),90+rand(3));
    }
    for(let i=0;i<52;i++) {
      const x=rand(W),y=94+rand(14);
      box(i%3?'f9cc7e':'e9ab67',x,y,x+rand(12),y);
      if(i%3===0) {
        box('ce8050',x+3,y+2,x+5,y+2);
        box('ffdc92',x+4,y+1,x+5,y+1); dot('d28b51',x,y+2);
      }
    }
  }

  {
    const {box,line,oval,poly,dot}=wrap(verge), rand=dice(164);
    // Near leaves and daisies stay below the claws.
    box('257765',0,14,255,15);
    for(let x=0;x<W;x+=3) {
      const y=12+Math.round(2*Math.sin(x*Math.PI/32));
      const h=3+rand(3);
      oval('8dbf48',x,y+2,6,3);
      poly('63ab44',x-4,y+3,x-6,y-h+2,x-1,y,x+4,y-h+2,x+3,y+4);
      line('d4e766',x-4,y,x-5,y-h+2,x-2,y,x-2,y-2,x+1,y);
    }
    for(const x of [0,39,75,108,165,209,246]) {
      for(let j=0;j<14;j++) {
        const u=x+rand(25)-12, v=10+rand(6), dx=rand(10)-5;
        poly('1a5a56',u,v+4,u+dx-3,v-4,u+dx,v-5,u+dx+3,v-2,u+2,v+5);
        line('318855',u,v+3,u+dx,v-4,u+dx+1,v-1,u+1,v+3);
        line('89c242',u+dx-2,v-3,u+dx,v-5,u+dx+1,v-3);
      }
    }
    for(const [x,y,k] of [[2,7,1],[12,11,0],[33,8,0],[42,11,2],[74,9,1],[83,12,0],[105,8,2],
      [112,6,0],[120,13,1],[156,11,2],[163,6,0],[172,10,1],[204,7,0],[215,10,2],[244,8,1],[252,10,0]]) {
      const [shade,c]=[['ffbd6a','fffecc'],['d74247','ff8162'],['9767ae','efadcf']][k];
      for(const [dx,dy] of [[0,-2],[2,0],[-2,0],[1,2],[-1,2]]) {
        oval(shade,x+dx,y+dy+1,1.5,1.5); oval(c,x+dx,y+dy,1.2,1.2);
      }
      oval('c4732f',x,y,1.7,1.7); box('ffe351',x-1,y-1,x,y);
      dot('fff9c4',x-1,y-1);
    }
  }
  save('horizon',sky,3);
  save('path',ground,3);
  save('verge',verge,3);
};
