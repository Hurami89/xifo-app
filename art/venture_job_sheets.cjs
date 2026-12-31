/**
 * New Ventures jobs. Base likenesses are from Kaza's own four character
 * portraits (the app's km sheets). Clothes, weapons, gestures and effects
 * are pixel-drawn below in the app's logical 144 x 100 frame coordinates.
 * Usage: node art/venture_job_sheets.cjs <path/to/km> <path/to/output/gm>
 * Requires Node 22 and sharp. No generation service, fonts or remote data.
 */
const sharp=require('sharp'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
const dir=process.argv[2]||path.resolve(__dirname,'../assets/ventures/km'),out=process.argv[3]||path.resolve(__dirname,'../assets/ventures/gm');
fs.mkdirSync(out,{recursive:true});
const W=144,H=100,CX=56,FOOT=84;
const ink='100e23',gold=['642734','ad5227','f19630','ffd35c','ffffbc'],steel=['34264e','535686','98b8dc','e0f4ff','ffffff'],warm=['6c2232','b85239','ee8752','ffd090','fff8cc'];
const pal = s=>s.split(' ');
const color={
 DNC:pal('130e21 2c1729 8b0d25 c9182a fa3434 ff9471'),SCH:pal('100f20 181827 262639 42435a 6b6d8a f8eddb'),
 GEO:pal('251a3e 3d2957 6d4886 277579 38cba5 aefed4'),RUN:pal('141224 221928 3c2736 923027 ca4830 ff9552')
};
const accents={
 DNC:pal('100c1c 1b1928 2e2537 503847 92645f ffe481'),SCH:pal('46202c 702536 9a3245 be4655 ed855d ffd985'),
 GEO:pal('46152a 802231 b63620 dc5425 ff8c30 ffdb84'),RUN:pal('0c1e38 143268 155cba 1699df 6fe6ff edffff')
};
const cream=pal('4b3045 785260 a7817d d7b99d ffe8c2 ffffee');
const skin=['','803934 ad4a3b ea8757 ffc694 ffe7b9','763247 ae5043 ec8c60 ffca9e ffe2ba','7f4350 b25c49 ea956c ffc697 ffe4be','7f4350 b25c49 ea956c ffc697 ffe4be','8f4241 b34a32 ee8351 ffbd82 ffe5b1','8f4241 b34a32 ee8351 ffbd82 ffe5b1','753332 a14f31 d47442 f6a562 ffd391','2b203d 453453 695a79 9083a1 c6b5c0'].map(pal);
const hair=['','321b33 683233 a4542f df7e38 ffc774','32172f 702534 a64b28 e4884a ffd58a','302342 675980 958eae d0cce0 fffced','302342 675980 958eae d0cce0 fffced','4c2433 a24429 d9772b f4b044 ffe18b','562439 a9442a ec8338 f8c758 fff7b3','451632 89252b d54726 fd7535 ffca7b','12162f 2c2946 4b4b71 8088ae bfc8e7'].map(pal);
const heros=['','Aeodin','Lazulai','Dario','Kayame','Dario','Lazulai','Lazulai','Dario'];
const heads={};
async function loadHeads(){
 for(const h of [...new Set(heros.slice(1))]){
  const load=async(m,k)=>sharp(path.join(dir,h+'_MNK'+m+'.png')).extract({left:0,top:0,width:64*k,height:64*k}).resize(64,64,{kernel:'nearest'}).ensureAlpha().raw().toBuffer();
  const src=await load('',3);
  const {data:m,info}=await sharp(path.join(dir,h+'_MNK_m.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  heads[h]=(x,y,race)=>{
   let n=(x+y*64)*4;
   if(x<0||x>=64||y<0||y>39||(!src[n+3])||(y>=35&&x<23)||(y>=39&&x<30))return;
   const has=row=>m[(x*2+(y*2+row*256)*info.width)*4+3];
   for(let i=0;i<4;i++) if(has(i)) return hair[race][4-i];
   for(let i=0;i<4;i++) if(has(i+4)) return skin[race][4-i];
   let c=src.subarray(n,n+3).toString('hex');
   if(src[n]+src[n+1]+src[n+2]<124)return ink;
   if(h==='Lazulai'&&src[n]===src[n+1]&&src[n+1]===src[n+2])return hair[race][src[n]<100?1:src[n]<150?2:src[n]<230?3:4];
   return c;
  };
 }
}
function make(job,race,f){
 const pic=Buffer.alloc(W*H*4),jobc=color[job],a=accents[job],h=hair[race],s=skin[race];
 const [D,S,G,R]=['DNC','SCH','GEO','RUN'].map(k=>k===job);
 const cat=race===7,big=race===8,taru=race===5||race===6,elf=race===3||race===4,woman=[2,4,6,7].includes(race);
 const pivotX=CX+[0,0,0,1,0,-1,-3,3,6,-1,0,-5][f],leg=taru?22:big?29:elf?29:27;
 const pivotY=FOOT-leg+[0,-1,0,-1,1,0,1,-2,1,1,-2,2][f];
 const flare=f===8||f===10,walk=f>=3&&f<=5,brace=f===6;
 const ox=pivotX,oy=pivotY;
 const px=(x,y,c)=>{
   x=Math.round(x)+ox;y=Math.round(y)+oy;
   assert(x>=0&&y>=0&&x<W&&y<H,'Out of frame '+job+' '+race+' '+f+' '+x+' '+y);
   if(!c)return;
   pic.writeUInt32BE(parseInt(c,16)*256+255,4*(x+W*y));
 };
 function line(c,x,y,x2,y2,t=0) {
   const len=Math.ceil(Math.max(Math.abs(x-x2),Math.abs(y-y2)))||1;
   for(let i=0;i<=len;i++)for(let j=-t;j<=t;j++)for(let k=-t;k<=t;k++)if(j*j+k*k<=t*t+t*.4)px(x+(x2-x)*i/len+j,y+(y2-y)*i/len+k,c)
 }
 function poly(c,v,b=ink){
   const n=v.length/2;
   let y0=100,y1=-100;
   for(let k=1;k<v.length;k+=2){y0=Math.min(y0,v[k]);y1=Math.max(y1,v[k])}
   for(let y=Math.floor(y0);y<=Math.ceil(y1);y++) {
    let xs=[];
    for(let i=0;i<n;i++){
     let j=(i+1)%n,X=v[2*i],Y=v[i*2+1],Z=v[j*2],Q=v[j*2+1];
     if((Y>y)!=(Q>y))xs.push(X+(Z-X)*(y-Y)/(Q-Y));
    }
    xs.sort((p,q)=>p-q);
    for(let t=0;t<xs.length;t+=2)for(let x=Math.ceil(xs[t]);x<=xs[t+1];x++)px(x,y,c);
   }
   if(b)for(let i=0;i<n;i++){let j=(i+1)%n;line(b,v[2*i],v[2*i+1],v[2*j],v[2*j+1])}
 }
 const stamp=(x,y,c,rows)=>rows.forEach((r,i)=>[...r].forEach((v,k)=>{if(v!=='.')px(x+k,y+i,c[v])}));
 function path(c,v,t=0){for(let i=0;i<v.length-2;i+=2)line(c,v[i],v[i+1],v[i+2],v[i+3],t)}
 function glint(x,y,col,r=2){line(col,x,y-r,x,y+r);line(col,x-r+1,y,x+r-1,y);px(x,y,'ffffff')}
 const sway=[1,-1,0,-2,0,3,-3,3,5,2,-6,4][f];
 const tor=big?13:taru?7:woman?8:9;
 const ey=taru?10:13,ank=FOOT-oy-1;
 const step=[0,0,0,-6,4,7,-2,-4,-4,2,0,2][f];
 const lfoot=[-8+step+(D?-2:0),ank-(f===4?5:D&&f===10?8:0)],rfoot=[8-step,ank-(f===5?4:f===11?5:0)];
 // Flicking tails, rear cape and ribbons behind the legs.
 if(big||cat) {
   let p=[-4,ey+1,-16,ey+5,-25,ey+4+sway,-32,ey-3+sway,-29,ey-12+sway,-24,ey-10+sway];
   path(ink,p,big?4:3);path(cat?h[1]:s[1],p,big?3:2);path(cat?h[3]:s[3],p,1);
   line(cat?h[4]:s[3],-29,ey-12+sway,-25,ey-11+sway,1);
 }
 if(R||S||G){
   let q=[-5,1,-16,5,-21,14+sway,-28,16+sway,-19,19+sway,-14,17+sway,-15,20+sway,-4,16,7,20,10,14];
   if(taru)for(let i=1;i<q.length;i+=2)q[i]=Math.min(ank-1,q[i]);
   poly(jobc[1],q);
   let lift=taru?Math.min(ank-18,sway):sway;
   poly(jobc[2],[-8,3,-16,8,-20,14+lift,-25,16+lift,-15,15+lift,-8,12],null);
   path(G?gold[2]:jobc[4],[-10,6,-16,13+lift,-21,16+lift]);
   if(R){
    // Angled coat tails finish just above the greaves.
    const hem=Math.min(ank-1,20+sway);
    poly(jobc[2],[-5,ey-3,-13,ey-4,-25,hem-5,-18,hem,-10,hem-1,-2,ey]);
    path(gold[2],[-24,hem-5,-18,hem-1,-10,hem-2]);
    path(jobc[4],[-21,hem-5,-17,hem-3,-11,hem-5]);
   }
 }
 if(D){
   for(let i=0;i<2;i++){
    let z=4+i*6+(f===10?-7:0)-(taru?3:0);
    let p=[-7,3,-16,z,-24,z+4+sway,-33,z+sway,-39,z+3+sway];
    path(ink,p,3);path(jobc[i?2:3],p,2);path(jobc[i?4:5],p.map((k,n)=>n%2?k-1:k),0);
    line(gold[3],-39,z+2+sway,-38,z+4+sway);
   }
 }
 function boot([x,y],z){
  let q=x-(x>0?2:-2);
  line(ink,z,ey-2,q,y-5,5);line(jobc[1],z,ey-2,q,y-5,4);
  line(jobc[R?3:2],z-1,ey-1,q-2,y-6,2);
  poly(ink,[q-4,y-8,q+4,y-8,q+4,y-5,x+6,y-3,x+7,y,x-4,y,x-4,y-4]);
  path(R||D?steel[1]:jobc[2],[q-2,y-7,x-2,y-3,x+2,y-2],1);
  line(R?gold[2]:G?cream[3]:a[3],x+1,y-3,x+4,y-3);
  if(R)line(cream[4],q-2,y-9,q+1,y-9,1);
  path(gold[2],[q-3,y-7,q+1,y-6,q+3,y-7]);px(q+2,y-7,gold[4]);
 }
 boot(rfoot,4);boot(lfoot,-5);
 function arm(x,y,z){
  const u=z*tor,side=Math.sign(x-u)||z,cut=x-4*side;
  let ax=Math.round(u+(x-u)*.40),ay=Math.min(y+3,Math.round((y+5)/2)+5);
  if(z<0&&x>8){ax+=2;ay-=1}
  const p=[u,4,ax,ay,x,y];
  path(ink,p,5);path(jobc[1],p,4);path(D?a[2]:G?cream[4]:jobc[3],p.map((v,i)=>i%2?v-1:v),2);
  path(G?cream[5]:jobc[4],[u-2,3,ax-1,ay-2]);
  if(Math.abs(x-u)>8){
    // Angular bracer, rolled cuff and gold stud at the wrist.
    const t=R?jobc:G?a:S?cream:accents.DNC;
    poly(t[1],[ax-1,ay-3,cut+side,y-4,cut+side,y+3,ax-1,ay+3]);
    path(t[3],[ax,ay-2,cut,y-3]);path(t[2],[ax+1,ay,cut,y-1],1);
    line(gold[2],cut,y-3,cut,y+3);line(gold[4],cut-1,y-3,cut,y-2);
    px(ax,ay-1,gold[3]);px(ax+1,ay,gold[2]);
  }
  if(D||S||G){
    const trim=G?cream:S?jobc:jobc;
    poly(trim[2],[u-5,4,u-3,1,u+2,0,u+5,3,u+4,6,u-2,7,u-5,6]);
    path(trim[4],[u-4,4,u-2,2,u+2,1,u+3,2]);
    path(gold[2],[u-4,6,u-2,6,u+3,5]);px(u-2,5,gold[4]);
  }
  if(R) {
   let t=z*tor;
   poly(jobc[2],[t-7,0,t+1,-3,t+7,1,t+5,7,t-1,8,t-7,5]);
   path(gold[3],[t-6,0,t+1,-2,t+6,1]);path(jobc[4],[t-5,2,t+1,0,t+4,2]);px(t-3,1,'ffffff');
   path(gold[2],[t-5,4,t,2,t+4,3]);path(gold[2],[t-6,5,t-2,7,t+5,6]);glint(t,4,gold[4],2);
  }
 }
 function fist(x,y){
  poly(ink,[x-3,y-2,x,y-4,x+3,y-2,x+4,y+1,x+2,y+4,x-3,y+3]);
  let c=R?steel:s;
  line(c[1],x-1,y+1,x+2,y,2);line(c[3],x-1,y-2,x+2,y-1,1);px(x,y-2,c[4]);px(x+1,y+1,c[2]);
 }
 const br=big?2:taru?-2:0;
 let far=[[15,10],[15,9],[15,8],[11,10],[14,9],[16,10],[7,6],[17,-1],[22,4],[12,8],[19,0],[11,9]][f];
 let hand=[[ -10,11],[-10,10],[-10,9],[-14,10],[-7,11],[1,11],[-16,4],[8,3],[15,10],[2,7],[12,4],[-9,11]][f];
 if(R)hand=[[10,13],[10,12],[10,11],[8,12],[11,11],[12,11],[-2,1],[12,1],[16,11],[10,12],[12,5],[8,10]][f];
 if(S||G)hand=[[-8,11],[-8,10],[-8,9],[-11,12],[-7,10],[-3,10],[-12,3],[8,0],[13,6],[0,9],[12,-1],[-7,11]][f];
 if(taru){hand[1]-=R&&f!==6&&f!==7?4:2;far[1]-=2}
 far[0]+=br;hand[0]+=br*Math.sign(hand[0]);
 arm(...far,1);fist(...far);
 let L=tor+3;
 poly(jobc[1],[-tor,-2,tor,-2,tor-1,ey-4,L,ey+5,6,ey+7,0,ey+3,-5,ey+7,-L-2,ey+5,-tor,ey-4]);
 poly(jobc[3],[-tor+2,1,tor-2,1,tor-3,ey-3,1,ey,-tor+3,ey-2],null);
 poly(a[2],[-6,1,7,1,3,ey-3,-2,ey-2],null);
 path(gold[3],[-7,2,2,ey-3,7,1]);
 path(gold[1],[-tor,ey-1,-1,ey+1,tor-1,ey-1],1);path(gold[3],[-tor,ey-2,-1,ey,tor-1,ey-2]);
 for(let i=-2;i<3;i++)line(jobc[i%2===0?2:4],i*4,ey+2,i*5,ey+4);
 path(gold[2],[-L,ey+4,-5,ey+5,0,ey+2,6,ey+5,L-1,ey+4]);
 if(D||G)path(D?jobc[5]:a[4],[-L,ey+3,-5,ey+4,0,ey+1,6,ey+4,L-1,ey+3]);
 line(ink,-8,0,7,0,2);line(jobc[4],-7,0,6,0,1);
 stamp(-1,1,[ink,gold[2],gold[4],R?a[4]:D?'ff4661':G?'35fcbe':'ffaf84'],['.010.','01310','12321','01310','.011.','..0..']);
 if(D){
   // Dancer's Casaque. Tiered scarlet flounces, dark sleeves, an emerald sash.
   for(let i=0;i<3;i++){
     const y=1+i*3,x=7-i;
     path(jobc[2],[-x,y,1,y+3,x,y],1);
     path(jobc[4],[-x,y,-x+3,y+2,0,y+1,3,y+3,x,y]);
     px(-x+2,y+1,jobc[5]);px(2,y+2,jobc[5]);
   }
   line('195741',-tor,ey-1,tor-1,ey-1,1);line('6ec376',-tor,ey-2,tor-1,ey-2);
   for(let i=0;i<(woman?2:1);i++){
     const y=ey+2+i*3,L=tor+2+i*3;
     const p=[-L,y+1,-L+3,y-1,-L+6,y+1,-4,y,-1,y+2,4,y,8,y+2,L,y];
     path(jobc[2],p,1);path(jobc[4],p);px(-L+3,y-1,jobc[5]);px(3,y+1,jobc[5]);
   }
   glint(-5,ey-1,gold[3],2);
 }
 if(S){
   // Dark academic gown, white linen cravat and an oxblood neck ribbon.
   poly(cream[4],[-7,0,-2,1,1,3,6,0,4,7,1,ey-1,-3,6],cream[2]);
   path(cream[5],[-4,2,1,5,5,2]);path(a[2],[-2,3,1,4,4,3],1);
   line(a[3],1,4,2,ey-3,1);px(1,4,gold[3]);
   for(let i=0;i<3;i++){px(-5,5+i*3,gold[4]);px(6,5+i*3,gold[3]);}
   path(jobc[4],[-L,ey+5,-5,ey+6,0,ey+2,6,ey+5,L-1,ey+4]);
 }
 if(G){
   // Ceremonial tunic with purple knotwork over ivory, red edging and beads.
   poly(cream[4],[-tor,0,tor,0,tor-2,ey-2,L,ey+5,0,ey+6,-L,ey+4,-tor+2,ey-2]);
   path(jobc[2],[-tor,1,1,ey-1,tor-1,2],1);
   path(a[3],[-tor+2,0,2,ey-3,tor,0]);line(jobc[1],-tor,ey,tor,ey,1);
   for(let x=-tor+1;x<tor;x+=4){px(x,ey,gold[3]);px(x+1,ey,jobc[4])}
   path(a[3],[-L,ey+4,0,ey+5,L,ey+4]);
   glint(1,6,gold[3],3);
 }
 // The project portraits keep their original pixel clusters. Race-specific hair, ears, tail and coat proportions.
 const scale=taru?.815:big?.80:elf?.69:.73;
 const hx=f===11?-5:f===8?2:0,hy=-1;
 for(let y=-Math.ceil(39*scale);y<=0;y++)for(let x=-26;x<=24;x++){
   let k=Math.round(34+x/scale),l=Math.round(39+y/scale);
   let c=heads[heros[race]](k,l,race);
   if(c)px(hx+x,hy+y,c);
 }
 if(elf||taru){
   let tip=taru?-24:-23;
   poly(s[3],[hx-8,-12,hx+tip,-18,hx-17,-9,hx-10,-5,hx-7,-6]);
   path(s[1],[hx-9,-11,hx-19,-15,hx-13,-9,hx-10,-8]);
   px(hx-10,-7,gold[3]);px(hx-10,-6,gold[2]);
 }
 if(cat){
   for(const z of [-1,1]){
     poly(h[2],[hx+z*5,-23,hx+z*16,-33,hx+z*14,-18]);
     poly(s[1],[hx+z*8,-23,hx+z*14,-30,hx+z*13,-21],null);
     path(s[3],[hx+z*10,-23,hx+z*13,-27,hx+z*12,-22]);
   }
 }
 if(big){
   poly(s[1],[hx-4,-5,hx+5,-3,hx+10,-5,hx+8,0,hx+3,2,hx-1,-1]);
   path(s[3],[hx-1,-4,hx+3,-2,hx+8,-4]);
 }
 // Nearest-neighbour reduction can erase the project portrait's eye glint.
 const eye=hx+Math.round(3*scale)-2, brow=-Math.round(12*scale)-1;
 let iris=big?'ffc550':taru?'37ace6':elf?'4be891':cat?'8ade50':woman?'c981ff':'58bacc';
 if(f!==11)stamp(eye,brow,[ink,'fff8ce',iris],['00000','0100.','1000.','1022.','.00..']);
 else {line(s[3],eye,brow,eye+4,brow,2);path(ink,[eye,brow+1,eye+4,brow+2,eye+3,brow]);}
 const hat=taru||big?-25:-22;


 if(D){
   // Armour rosette on a feathered jeweled circlet.
   path(ink,[hx-17,-17,hx-7,-19,hx+4,-17,hx+15,-19],2);
   path(jobc[3],[hx-17,-17,hx-7,-19,hx+4,-17,hx+15,-19],1);
   path(gold[3],[hx-17,-18,hx-7,-20,hx+4,-18,hx+15,-20]);
   poly(jobc[2],[hx-12,-17,hx-19,hat,hx-22,hat-12,hx-14,hat-8,hx-12,-21]);
   path(jobc[4],[hx-13,-18,hx-17,hat-4,hx-20,hat-9],1);
   path(gold[2],[hx-12,-17,hx-15,hat-3,hx-19,hat-8]);
   poly(jobc[3],[hx-14,-17,hx-25,-18,hx-29,-25,hx-19,-24]);
   line(jobc[5],hx-16,-19,hx-26,-23);
   stamp(hx-18,-23,[ink,jobc[2],jobc[3],jobc[4],jobc[5],gold[3],gold[4]],[
    '..000..000..','004330043300','043333333210','033412243210','.0325561320.','003155412300','043311122210','033231233210','01210232210.','.000021110..','.....0000...']);
   glint(hx+3,-17,gold[3],2);
 }
 if(S){
   // Academic cap. A swinging cord and brass tassel sit on the front left corner.
   poly(jobc[1],[hx-15,hat-1,hx+15,hat-1,hx+15,hat+5,hx+2,hat+7,hx-15,hat+5]);
   path(a[3],[hx-14,hat+3,hx+2,hat+5,hx+14,hat+3],1);
   path(gold[3],[hx-14,hat+5,hx+2,hat+7,hx+14,hat+5]);
   poly(jobc[2],[hx-24,hat-3,hx,hat-9,hx+24,hat-3,hx+4,hat+3]);
   poly(jobc[3],[hx-18,hat-3,hx,hat-8,hx+18,hat-3,hx+4,hat],null);
   path(jobc[4],[hx-22,hat-3,hx,hat-8,hx+21,hat-3]);
   path(gold[3],[hx+1,hat-3,hx-15,hat,hx-16,hat+9],1);
   let xt=hx-17+sway;
   path(ink,[hx-16,hat+9,xt,hat+17],3);path(gold[2],[hx-16,hat+9,xt,hat+17],2);line(gold[4],hx-17,hat+10,xt-1,hat+16);
   line(a[3],hx-18,hat+10,hx-14,hat+10,1);
   glint(hx+1,hat-3,gold[3],2);
   // Thin gold spectacles that leave the original irises exposed.
   path(gold[2],[hx-7,brow-1,hx-2,brow-1,hx+6,brow-1,hx+8,brow,hx+11,brow-1,hx+14,brow-1]);
   path(gold[3],[hx-1,brow,hx,brow+5,hx+5,brow+5,hx+6,brow]);px(hx,brow+4,'ffffff');
 }
 if(G){
   // Broad galero, tall crown, cream drape, beaded fringe and swaying tassels.
   const tt=hat+1;
   let dx=hx-19+Math.round(sway/2);
   poly(cream[3],[hx-23,tt+2,hx-15,tt+4,dx+4,-2,dx+2,5,dx-7,2,dx-4,-7]);
   path(cream[5],[hx-21,tt+3,dx-1,-6,dx-4,1],1);
   path(a[2],[hx-16,tt+5,dx+1,-4,dx-1,4]);line(jobc[2],dx-6,0,dx+2,3,1);
   poly(a[2],[hx-19,tt+2,hx-11,tt-9,hx-4,tt-12,hx+7,tt-11,hx+15,tt-5,hx+19,tt+1]);
   poly(a[3],[hx-14,tt,hx-9,tt-8,hx+3,tt-10,hx+11,tt-6,hx+15,tt],null);
   path(a[4],[hx-12,tt-4,hx-6,tt-10,hx+3,tt-11,hx+8,tt-8]);
   path(cream[4],[hx-15,tt-3,hx,tt-5,hx+15,tt-3],1);
   path(jobc[1],[hx-15,tt-2,hx,tt-4,hx+15,tt-2]);
   for(let i=-10;i<=10;i+=5)glint(hx+i,tt-4+Math.abs(i)/5,gold[3],2);
   poly(a[2],[hx-28,tt+1,hx-15,tt-2,hx,tt-3,hx+18,tt-2,hx+27,tt+1,hx+23,tt+4,hx+4,tt+6,hx-18,tt+5]);
   path(a[4],[hx-24,tt+1,hx-8,tt,hx+9,tt,hx+23,tt+1],1);
   path(gold[3],[hx-26,tt+2,hx-11,tt+3,hx+9,tt+4,hx+24,tt+2]);
   for(let x=-22;x<=23;x+=5){px(hx+x,tt+5,cream[4]);px(hx+x,tt+6,a[4])}
   for(let z of [-1,1]){
    let tx=hx+z*22,xe=tx+Math.round(sway/2),y=tt+14;
    line(ink,tx,tt+4,xe,y,1);line(gold[3],tx,tt+4,xe,y);
    line(ink,xe,y,xe,y+4,2);line(a[3],xe,y,xe,y+4,1);glint(xe,y-2,gold[3],2);
   }
   stamp(hx-16,tt-2,[ink,jobc[2],jobc[4],jobc[5],gold[2],gold[4]],[
    '...000...','..05550..','.0533350.','053322240','052221140','042211140','.0411140.','..04440..','...040...','...050...','....0....']);
 }
 if(R){
   // Runeist bandeau. Damask ties behind the ear, gold piping and a blue enamel clasp.
   const ty=-13+sway;
   poly(jobc[3],[hx-13,-21,hx-21,-20,hx-28,ty,hx-23,ty,hx-24,ty+4,hx-17,-15,hx-12,-15]);
   path(jobc[4],[hx-14,-20,hx-20,-18,hx-25,ty]);line(gold[3],hx-20,-17,hx-21,ty);
   path(ink,[hx-15,-19,hx-3,-18,hx+4,-17,hx+15,-19],3);
   path(jobc[2],[hx-15,-19,hx-3,-18,hx+4,-17,hx+15,-19],2);
   path(jobc[4],[hx-15,-20,hx-3,-19,hx+4,-18,hx+15,-20]);
   path(gold[3],[hx-15,-21,hx-3,-20,hx+4,-19,hx+15,-21]);
   path(gold[2],[hx-15,-17,hx-3,-16,hx+4,-15,hx+15,-17]);
   for(let i=-12;i<14;i+=6)glint(hx+i,-18,gold[3],2);
   poly(a[2],[hx,-17,hx+3,-21,hx+7,-17,hx+3,-13],gold[2]);glint(hx+3,-17,a[4],2);
 }
 // Solid, faceted blades with a broad fuller and contrasting edge. Pivot in the grip.
 function sword(x,y,angle,great){
   const u=Math.cos(angle),v=Math.sin(angle),ln=great?38:19,ww=great?5:3;
   const pt=(a,b)=>[x+u*a-v*b,y+v*a+u*b];
   const verts=(...v)=>v.flatMap(p=>pt(...p));
   const reach=great?9:5;
   path(ink,verts([-5,0],[7,0]),2);line(gold[3],...pt(-4,0),...pt(6,0));
   let k=great?a:steel;
   poly(k[1],verts([5,-ww+1],[ln-8,-ww],[ln,0],[ln-8,ww],[5,ww-1]));
   poly(k[great?3:2],verts([6,-ww+2],[ln-8,-ww+1],[ln-2,0],[ln-8,1],[6,1]),null);
   path(great?a[5]:steel[4],verts([6,-ww+2],[ln-8,-ww+1],[ln-2,0]));
   path(great?jobc[4]:steel[3],verts([7,ww-2],[ln-8,ww-1],[ln-2,0]));
   if(great){
    path(jobc[1],verts([6,0],[ln-8,0]),1);
    for(let i=10;i<ln-9;i+=6)path(a[4],verts([i,-2],[i+2,0],[i,2]));
    if(flare||f===1)glint(...pt(ln-5,-2),a[4],4);
   }
   const guard=verts([8,-reach],[5,-reach+3],[4,0],[5,reach-3],[8,reach]);
   path(ink,guard,2);path(gold[2],guard,1);path(gold[4],guard);
   line(ink,...pt(6,-1),...pt(6,1),2);line(great?a[3]:jobc[3],...pt(6,-1),...pt(6,1),1);px(...pt(6,0),'ffffff');
 }
 if(D)sword(...far,[-.55,-.64,-.7,-.36,-.5,-.7,-.1,-.95,-.35,-.9,-.9,.3][f],false);
 if(S){
   // Fanned open grimoire in brass corners with an animated paper leaf and ribbon.
   const x=far[0]+4,y=far[1]-4;
   if(flare||f===7){
    poly('fff5c3',[x,y,x-3,y-13,x+1,y-17,x+4,y-14,x+3,y-3]);
    line(gold[2],x,y-13,x+1,y-7);
   }
   for(const z of [-1,1]){
     poly(a[1],[x,y-5,x+z*11,y-8,x+z*10,y+5,x,y+8]);
     poly('fff1c3',[x,y-5,x+z*6,y-8,x+z*10,y-7,x+z*8,y+3,x,y+6],gold[1]);
     for(let i=0;i<3;i++)line(i===0?a[1]:gold[1],x+z*2,y-4+3*i,x+z*7,y-5+3*i);
     path(gold[3],[x+z*10,y+1,x+z*9,y+4,x+z*6,y+5]);
   }
   line(a[3],x,y+4,x+1,y+11,1);line(gold[3],x,y+10,x+1,y+10);
 }
 if(G){
   // Bronze handbell and the suspended geomancy focus.
   const x=far[0]+4,y=far[1]-8;
   line(ink,x,y-6,x,y+9,2);line(gold[3],x,y-5,x,y+9,1);
   poly(gold[2],[x-4,y-2,x,y-4,x+4,y-2,x+5,y+4,x+8,y+6,x+7,y+8,x-7,y+8,x-8,y+6,x-5,y+4]);
   path(gold[4],[x-5,y+4,x-3,y-1,x,y-3]);line(gold[4],x-6,y+6,x+6,y+6);
   line(jobc[2],x-4,y+2,x+4,y+2,1);glint(x,y+2,jobc[5],2);
   line(gold[2],x-1,y+9,x+1,y+9,1);
   const ux=-27+sway,uy=1-sway,rad=flare?9:7;
   function orb(c,r,t) {for(let i=0;i<64;i++){let p=i*Math.PI/32;line(c,ux+Math.cos(p)*r,uy+Math.sin(p)*r,ux+Math.cos(p+.12)*r,uy+Math.sin(p+.12)*r,t)}}
   orb(ink,rad,2);orb(gold[2],rad,1);orb(gold[4],rad-1,0);orb(jobc[4],rad-3,1);glint(ux,uy,jobc[5],rad-2);
   for(let i=0;i<4;i++){let angle=(f+i*3)*Math.PI/6;glint(ux+Math.cos(angle)*(rad+2),uy+Math.sin(angle)*(rad+2),jobc[4],2)}
 }
 arm(...hand,-1);
 if(D)sword(...hand,[2.62,2.71,2.8,2.82,2.64,2.5,3.6,-.67,.42,2.64,.55,2.77][f],false);
 if(R)sword(...hand,[-.91,-.97,-1.03,-.67,-.8,-.94,-2.34,-1.06,.18,-.6,-.89,.08][f],true);
 fist(...hand);
 if(G||S){
  if(f===8||f===10||f===7) {
    glint(hand[0]+10,hand[1]-14,G?jobc[5]:gold[3],4);
    glint(hand[0]+17,hand[1]-8,G?a[4]:jobc[5],2);
  }
 }
 if(D&&(f===7||flare)){
   for(let j=0;j<5;j++){let x=-22+12*j,y=-17+10*Math.sin(f+j);line(jobc[4],x,y,x+2,y-2,1);px(x+1,y-1,gold[4])}
 }
 if(R&&(f===9||f===10)){
   let q=f===9?[-29,20]:[-33,2,30];
   q.forEach((x,i)=>{
    let y=-17+Math.sin(i*4)*8;
    path(jobc[1],[x-5,y,x,y-7,x+5,y,x,y+7,x-5,y],2);
    path(a[4],[x-5,y,x,y-7,x+5,y,x,y+7,x-5,y],0);
    line(jobc[5],x,y-3,x,y+3,1);
    glint(x+4,y-1,a[4],2);
   })
 }
 // One-pixel edge cleanup on the assembled transparent silhouette.
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
  let i=(y*W+x)*4;
  if(pic[i+3]===0)continue;
  const adjacent=[i-4,i+4,i+W*4,i-W*4].filter(n=>pic[n+3]);
  if(!adjacent.length&&x<ox+12&&y<oy-7)pic[i+3]=0;
 }
 return pic;
}
async function main(){
 await loadHeads();
 for(const [j,job] of Object.keys(color).entries())for(let r=1;r<=8;r++){
  let sheet=Buffer.alloc(W*6*H*2*4),frames=[];
  for(let f=0;f<12;f++){
   const pixels=make(job,r,f);
   for(let y=0;y<H;y++)pixels.copy(sheet,4*((y+H*Math.floor(f/6))*W*6+W*(f%6)),4*y*W,4*(y+1)*W);
   frames.push(pixels);
  }
  for(let n=0;n<12;n++)for(let k=0;k<n;k++)if(frames[n].equals(frames[k]))throw Error('Repeating pose '+job+' '+r+' '+n);
  await sharp(sheet,{raw:{width:W*6,height:H*2,channels:4}}).resize(W*6*3,H*2*3,{kernel:'nearest'}).png({compressionLevel:9}).toFile(path.join(out,job+'_'+r+'.png'));
 }
 console.log('Compiled 4 jobs x 8 looks x 12 unique poses.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
