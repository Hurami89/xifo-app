/**
 * Pixel swimmers for the app's first-person fishing scene. Run from the app root:
 * node art/make_angler.cjs [--check]. pngjs is in the existing Expo toolchain.
 * The moving parts are drawn on the 36 x 18 grid at each pose. We keep a separate
 * matching silhouette bank so mobile and web don't need per-frame tint masks.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const app = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(app, 'src/fishing/swimmers.tsx'), 'utf8');
const ids = source.match(/SWIM_IDS: readonly number\[\] = \[([\d,\s]+)\]/)[1].match(/\d+/g).map(Number);
const [, cols, frames] = source.match(/COLS = (\d+), FRAMES = (\d+)/).map(Number);
const rows = Math.ceil(ids.length * 2 * frames / cols);
const W = 36, H = 18, scale = 2;
const atlas = new PNG({ width: W * cols * scale, height: H * rows * scale, fill: true });
assert(atlas.width <= 2048 && atlas.height <= 2048);
const fish = require('../src/fishData.json').fish;
const paint = {
  // Shape, scale colour, fin colour, flank markings. Keep keys in the same order as SWIM_IDS.
  2216:'moss 49b56a b0ef79', 4288:'eel eae3cb 71586b zebra', 4289:'fish 6fa752 f5bb4f flecks',
  4290:'frog 74c540 fccd58', 4291:'slim e2b65c bd803c flecks', 4304:'nautilus 8572c6 dc94f0',
  4306:'deep 888a76 eb9844 bars', 4307:'cat 5b926b e5b45d flecks', 4310:'round ff8125 ffb845 speckle',
  4313:'slim dbcedd f1adbe pale', 4314:'round 42b4d4 f99659 bars', 4315:'eel 998659 e99550',
  4316:'deep 7084ab 67d9dd armor', 4317:'bug 94684f d7be86', 4318:'urchin a16ebc e79dff',
  4354:'fish 8ec7ce e77a85 rainbow', 4360:'slim 86adce 4a6995 stripe', 4361:'nautilus f0ca83 e77d5c',
  4379:'fish db806c 7d8790 flecks', 4383:'lobster ffb134 ffe273', 4384:'flat 595773 9295aa speckle',
  4385:'fish 83a05d f9b54c stripe', 4399:'fish 8cbfd5 2868e4 flecks', 4401:'carp c4a054 f4903e scales',
  4402:'turtle e9574e ffb353', 4403:'round f4cd3c ef8a24 spots', 4426:'carp f0daba ea6a35 koi',
  4427:'carp f6c034 ee6728 scales', 4428:'fish 616785 5e89b6 stripe', 4429:'eel 474860 86a2b2',
  4443:'jelly 3072dd 75dcff', 4451:'shark 89a9ca 7192b9', 4454:'deep 6e8ac4 f7c342 stripe',
  4461:'deep 99acc2 ed9077 scales', 4462:'carp c67860 cdaa5d flecks', 4464:'round 9ca898 f66339 red',
  4469:'cat 797c9c e9a367', 4470:'slim 93ddea adf5ff scales', 4471:'slim 92b0bd 6990ad sword',
  4472:'lobster ea5034 ff9744', 4473:'deep 396eaa f6dd55 crescent', 4474:'squid dc526b ff987d',
  4477:'long 879854 dea24e flecks', 4478:'fish 9764be f8ac40 eyes', 4479:'marlin 357ec2 39ded6 bars',
  4480:'tuna 3b76b7 fbc841 stripe', 4481:'eel 9b8448 e96c4c spots', 4482:'slim 67a5b1 6cd1ca flecks',
  4483:'fish ec9837 ffc85e tiger', 4484:'shell d7a083 f4d1a9', 4485:'fish e982b1 e7536b flecks',
  4500:'round 7f9bb3 7690be spots', 4501:'round 688ea0 f7af43 spots', 4514:'round 5bc7b9 f7b825 stripe',
  4515:'frog d58141 ffca56', 4528:'fish 65cfdb 6daaff scales', 4579:'newt f4873c ffca41',
  4580:'deep f5be36 ff9236 butterfly', 5121:'deep fce04f f8eead idol', 5125:'newt a579cb f4aea6',
  5126:'newt 998855 f88e6f', 5128:'squid f6be97 ee6551', 5130:'slim b06f54 ffc16a speckle',
  5131:'shell d6929c c2d5ea', 5132:'fish eb645d e9954f bars', 5133:'bug 567f93 ee7e52',
  5135:'shark 7a889e 864777', 5136:'fish 6794b5 f7cb54 stripe', 5137:'long 9bba54 f7ae47 bars',
  5138:'eel 454867 d6e7ff ghost', 5139:'betta d6306c 4386db rainbow', 5141:'deep 3bba8b f56584 bars',
  5447:'jelly 9c67e6 ffbdff', 5448:'squid af7dd0 fb95c2', 5449:'slim 4aa2be 545db3 stripe',
  5450:'tuna 445293 e6b04f bars', 5451:'marlin 686d9d fdb35d stripe', 5452:'fish 669ba6 749bcb tiger',
  5453:'lobster d9434c f99864', 5454:'deep ec8680 f94874 scales', 5455:'octopus e35f47 f99366',
  5456:'shell 9a82b1 ffd5aa', 5457:'flat ad935b f1c662 speckle', 5458:'eel 698959 dba956',
  5459:'carp b69b4a dde165 scales', 5460:'fish a07961 fd9766 flecks', 5461:'slim 88bcb4 ea8b67 rainbow',
  5462:'fish 879857 d4c65f spots', 5463:'cat 488f98 8cd29c', 5464:'turtle 629342 f7bd44',
  5465:'frog 35a895 e0e672',
};
assert.deepEqual(ids, Object.keys(paint).map(Number));
for (const id of ids) assert(fish[id]);
const K = 0x131a32, pearl = 0xfff9de, white = 0xffffff, gold = 0xffdb66;
const { round, sin, cos, PI, abs, max, min } = Math;
const mix = (a,b,t) => {
  const channel = bit => round(((a>>bit)&255)*(1-t) + ((b>>bit)&255)*t);
  return (channel(16)<<16) | (channel(8)<<8) | channel(0);
};

function draw(id, pose) {
  const [shape,base,accent,pattern] = paint[id].split(' ');
  const C = parseInt(base,16), A = parseInt(accent,16);
  const D = mix(C,K,.49), B = mix(C,K,.25), H1 = mix(C,pearl,.46), L = mix(C,pearl,.79);
  const F = mix(A,K,.51), G = mix(A,pearl,.56);
  const clock = PI*2*pose/frames, kick = sin(clock), lag = cos(clock);
  const pixels = new Uint32Array(W*H);
  function dot(x,y,c) {
    x=round(x); y=round(y);
    if(x>0 && y>0 && x<W-1 && y<H-1) pixels[y*W+x]=c;
  }
  function line(x,y,u,v,c) {
    const n=max(1,Math.ceil(max(abs(u-x),abs(v-y))));
    for(let i=0;i<=n;i++) dot(x+(u-x)*i/n,y+(v-y)*i/n,c);
  }
  function oval(x,y,a,b,c) {
    for(let j=-b;j<=b;j++) for(let i=-a;i<=a;i++) if(i*i/(a+.32)**2+j*j/(b+.32)**2<=1) dot(x+i,y+j,c);
  }
  function triangle(x,y,u,v,s,t,c) {
    const n=Math.ceil(max(abs(s-x),abs(t-y),abs(s-u),abs(t-v)))+1;
    for(let i=0;i<=n;i++) line(x+(s-x)*i/n,y+(t-y)*i/n,u+(s-u)*i/n,v+(t-v)*i/n,c);
  }
  function eye(x,y,small=false) {
    if(small) { oval(x,y,1,1,K); dot(x,y-1,white); dot(x,y+1,gold); return; }
    oval(x,y,2,2,K); oval(x,y,1,1,gold);
    line(x-1,y,x,y,K); dot(x,y-1,K); dot(x-1,y-1,white); dot(x,y+1,pearl);
  }
  function sparkle(x,y) {
    dot(x,y,white);
    if(pose===1 || pose===5) { dot(x,y-1,L); dot(x,y+1,L); dot(x-1,y,L); dot(x+1,y,L); }
  }
  function fishBody() {
    const bill = shape==='marlin', shark = shape==='shark', slim = shape==='slim' || shape==='long' || bill;
    const roundBody = shape==='round', cat = shape==='cat', carp = shape==='carp', flat = shape==='flat';
    const deep = shape==='deep' || roundBody;
    const sail = shape==='betta', fork = shark || bill || shape==='tuna';
    const nose = bill?7:roundBody?5:2, mid = bill?16:14, y = 9;
    const end = roundBody?25:sail?23:27;
    const rise = flat?3:slim?3:deep?6:shark?3.4:4.6;
    // Tail tip, peduncle and fins have separate phases. Flipping the fish preserves the eye and mouth.
    const yaw = round(kick*2.5), tail = 33-round(abs(kick)*2), neck = y+round(sin(clock+.9));
    const top = y-(shark?6:sail?7:roundBody?3:5)+yaw, bottom = y+(fork?4:5)+yaw;
    triangle(end-3,neck,tail,top,tail-2,y+yaw,F);
    triangle(end-3,neck,tail,bottom,tail-2,y+yaw,F);
    if(sail) oval(tail-4,y+yaw,5,6,F);
    for(const tip of [top,bottom]){
      line(end-1,neck,tail,tip,A);
      line(end-1,neck,tail-2,(tip+y+yaw)*.5,A);
      line(tail,tip,tail-2,tip+(tip<y?1:-1),G);
    }
    if(sail)for(let i=-4;i<=4;i+=2)line(end-2,neck,tail-1,y+i+yaw,i%4?C:A);
    if(shark || bill){
      triangle(11,7,17,1,20,7,F);
      triangle(12,6,16,2,18,6,A);
      line(13,5,17,1,G);
      if(bill)line(1,9,9,9,H1);
    }else if(!flat){
      const h=deep?1:slim?4:2;
      triangle(10,7,15,h,22,7,F);
      for(let x=0;x<6;x++)line(13+x,6,15+x,h+(x>>1),x%2?F:A);
      line(15,h,19,h+2,G);
    }
    if(!slim&&!flat) triangle(15,11,21,15+round(lag),20,10,F);
    for(let x=nose;x<=end;x++){
      const front = x<mid;
      const t = front?(mid-x)/(mid-nose):(x-mid)/(end-mid);
      const height = rise*Math.sqrt(max(0,1-t*t));
      const radius = front ? max(.9,height*(fork?.72+.28*(1-t):1)) : max(1,height*(1-t*(deep?.55:.48)));
      const spine = front?y:y+round(t*t*(neck-y));
      const upper = round(spine-radius), lower=round(spine+radius*(slim?.8:1));
      for(let j=upper;j<=lower;j++){
        let c=j===upper?D:j<spine-1?B:j<spine+1?C:j===lower?H1:L;
        const skin = x>nose+6 && j>upper && j<=spine+1;
        if(j===upper+1 && x>nose+3 && (x+pose)%7!==1)c=H1;
        if(skin && ((x+2*(j%2))%4===0))c=j===spine?H1:B;
        if(skin && pattern==='stripe' && j===spine-1)c=D;
        if(skin && pattern==='rainbow' && j===spine)c=0xfd7892;
        if(skin && (pattern==='bars'||pattern==='armor'||pattern==='tiger') && ((x+(j>>1))%5<2) && j<spine+(x%2)) c=pattern==='tiger'?K:D;
        if(skin && (pattern==='flecks'||pattern==='spots'||pattern==='speckle') && (x*13+j*7)%11<2)c=D;
        if(pattern==='red' && j>spine)c=A;
        if(pattern==='koi'){
          if((x-10)**2+(j-6)**2<13 || (x-20)**2+(j-9)**2<8 || x<6)c=0xed4a28;
          if((x-15)**2+(j-9)**2<5 || (x-24)**2+(j-7)**2<5)c=K;
        }
        if(pattern==='crescent' && ((x+j/4)%10<3))c=gold;
        if((pattern==='idol'||pattern==='butterfly') && ((x-j/4+10)%9<3))c=K;
        if(skin && ((x-pose*3+19)%24===0) && j===spine-2)c=white;
        dot(x,j,c);
      }
    }
    // Cheek, gill, and the near pectoral fin.
    const gx=nose+7;
    if(shark)for(let x=9;x<=13;x+=2)line(x,8,x-1,10,D);
    else {line(gx,8,gx+1,10,B);dot(gx,11,D);dot(gx-1,10,H1);}
    const wing=(shark||bill)?6:4, flap=round(lag*(slim?1:2));
    if(!flat){
      triangle(gx+2,10,gx+wing+2,12+flap,gx+wing,10+flap,F);
      line(gx+2,10,gx+wing+1,11+flap,A);line(gx+2,10,gx+wing,10+flap,G);
    }
    if(carp || cat){
      line(nose+1,11,nose,13,D);
      line(nose+2,11,nose+5,14+round(kick),F);
      if(cat)line(nose+3,11,nose+10,15+round(lag),L);
    }
    if(pattern==='idol')line(14,2,25,1+round(lag),pearl);
    if(pattern==='eyes'){eye(6,8,true);eye(10,7,true);eye(14,7,true);}
    else if(pattern==='pale')dot(nose+4,8,H1);
    else {eye(nose+4,8,slim||shark||flat);if(flat)eye(nose+8,8,true);}
    if(!bill)line(nose,10,nose+(shark?6:2),10,K);
    if(shark) for(let x=4;x<8;x+=2)dot(x,10,white);
    if(!shark && !slim && pose===4)dot(nose,11,K);
    if(!flat)sparkle(12+pose,round(y-rise*.53));
  }

  function eel() {
    for(let x=33;x>=3;x--){
      const t=(x-3)/30, s=round(9+sin(9*t-clock)*(.7+t*4.4));
      const r=round((1-t)*2.35);
      const dark=pattern==='zebra' && x%5<2 || pattern==='ghost' && x%6===2;
      line(x,s-r,x,s+r,dark?K:C);
      dot(x,s-r,dark?K:D); dot(x,s+r,L);
      if(x%3===1&&r>0)dot(x,s-1,H1);
    }
    oval(6,9,4,3,C);line(2,10,6,10,D);line(3,11,7,11,L);eye(6,8);
    line(9,9,12,10+round(lag),A);
  }
  function arms() {
    const squid=shape==='squid', jelly=shape==='jelly', nautilus=shape==='nautilus';
    const x=jelly?18:13, y=7+round(kick);
    for(let i=0;i<6;i++){
      const dx=(i-2.5)*2;
      let u=x+dx, v=y;
      for(let n=1;n<=8;n++){
        const a=x+dx*(1+n*.12)+round(sin(clock+i+n*.61)*n*.32);
        const b=y+round(n*.92+sin(i+clock)*.85);
        line(u,v,a,b,i%2?D:C);
        if(n<6)line(u+1,v,a+1,b,n%2?H1:A);
        u=a;v=b;
      }
    }
    if(squid) {
      triangle(13,y,28,2,29,10,F); triangle(13,y,31,7,25,12,A);
      triangle(13,y-4,13,y+5,32,6,C);
      line(16,y-2,28,6,L);
    }
    if(nautilus){
      oval(22,8,8,7,D);oval(22,8,7,6,C);
      for(let j=0;j<10;j++){
        const a=j*.62;
        line(22+cos(a)*4,8+sin(a)*4,22+cos(a)*7,8+sin(a)*6,A);
      }
      oval(22,8,4,4,F);oval(22,8,3,3,G);oval(21,9,2,2,F);
    }
    if(jelly){
      const r=9+round(lag);
      oval(x,y,r,5,B);oval(x,y-1,r-1,4,C);
      for(let i=-6;i<=6;i+=3)oval(x+i,y+3,1,1,A);
      line(x-r+2,y,x+r-2,y,H1);line(x-3,y-4,x+1,y-4,L);sparkle(x-4,y-3);
      return;
    }
    if(shape==='octopus'){
      oval(17,y,9,6,D);oval(17,y-1,8,5,C);line(15,y-5,19,y-5,L);
      oval(22,y-1,1,1,H1);
    }
    oval(x,y+1,6,4,C);
    eye(x-3,y); eye(x+2,y);
    oval(x-1,y+3,1,1,F);dot(x-1,y+3,K);
    sparkle(x,y-2);
  }
  function crustacean(){
    const claw=shape==='lobster', head=claw?12:9;
    for(let i=0;i<6;i++){
      const x=head+i*2, swing=round(sin(clock+i)*2);
      line(x,10,x+swing,14,D);line(x+swing,14,x+swing-2,15,H1);
    }
    if(claw){
      for(const side of [-1,1]){
        const y=9+side*(4+round(kick));
        line(13,9,7,y,D);line(13,8,7,y-1,A);
        oval(6,y,4,2,C);line(2,y,6,y,K);line(4,y-1,7,y-1,G);
      }
    }else{
      oval(head+2,8,7,5,C);
      line(head,7,2,3+round(lag),G);line(head,9,2,12+round(kick),A);
    }
    const tail=8+round(kick*2);
    triangle(23,9,32,tail-3,32,tail+3,F);
    for(let dy=-2;dy<=2;dy+=2)line(24,9,32,tail+dy,A);
    for(let i=6;i>=0;i--){
      const x=head+i*2, y=round(8+sin(clock-i*.44)*i*.25);
      const h=4-(i>>1);oval(x,y,3,h,D);oval(x,y,2,h,C);
      line(x-1,y-h+1,x+1,y-h+1,H1);dot(x,y+1,A);
    }
    eye(head,7);sparkle(head+4,6);
  }
  function amphibian(){
    const turtle=shape==='turtle', frog=shape==='frog', head=frog?11:7;
    if(!frog){
      let y=9;
      for(let x=19;x<34;x++){
        const next=9+round(sin((x-19)*.3-clock)*(x-19)*.27);
        line(x-1,y,x,next,D);if(x<30)dot(x,next+1,C);
        y=next;
      }
    }
    for(let j=0;j<2;j++){
      const x=11+j*10, swing=round(sin(clock+j*PI)*3);
      line(x,10,x+swing,14,D);line(x+1,10,x+swing+1,14,C);
      line(x+swing,14,x+swing+4,15,A);
      if(frog&&j){
        // The toes curl during recovery and push back as the thigh extends.
        const ankle=13+round(lag*2);
        oval(23,11,4,3,B);
        line(23,12,30+swing,ankle,C);
        line(29+swing,ankle,30+swing,ankle-2,H1);
      }
    }
    oval(17,9,9,frog?4:3,C);line(11,11,21,11,L);
    for(let x=11;x<24;x+=4)dot(x,8,A);
    if(turtle){
      oval(20,8,9,6,F);oval(20,8,8,5,C);
      for(let x=15;x<=25;x+=5) {oval(x,7,2,2,D);line(x-1,6,x+1,6,A);}
      line(11,11,28,11,A);line(12,12,27,12,G);
    }
    oval(head,9,5,3,C);
    line(head-4,10,head+1,10,D);line(head-3,11,head+2,11,L);
    eye(head-1,frog?6:8);
    if(frog){ eye(head+4,6);dot(head+1,9,D); }
  }
  function stillLife(){
    if(shape==='moss'||shape==='urchin'){
      oval(18,9,7,6,D);
      for(let i=0;i<22;i++){
        const x=cos(i*2.4),y=sin(i*2.4);
        if(shape==='urchin')line(18+x*4,9+y*4,18+x*10,9+y*7,i%2?C:B);
        else oval(round(18+x*6),round(9+y*5),1,1,i%2?B:C);
        dot(18+x*4,9+y*3,i%2?A:C);
      }
      sparkle(15+pose%4,6+(pose>>2));
    }else{
      oval(18,10,9,5,D);oval(18,8,10,5,C);
      for(let j=-8;j<=8;j+=4) {
        line(18,13,18+j,4+abs(j)/2,F);
        line(18,12,19+j,5+abs(j)/2,G);
      }
      line(10,11,26,11,L);line(12,12,24,12,F);
      sparkle(14+pose,8);
    }
  }
  if(shape==='eel')eel();
  else if(['nautilus','octopus','squid','jelly'].includes(shape))arms();
  else if(['bug','lobster'].includes(shape))crustacean();
  else if(['turtle','frog','newt'].includes(shape))amphibian();
  else if(['shell','moss','urchin'].includes(shape))stillLife();
  else fishBody();

  // Ink only the exposed edges so that fins and tentacles stay separate.
  const result=pixels.slice();
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;
    if(pixels[i]) for(const n of [i-1,i+1,i-W,i+W])if(!pixels[n])result[n]=K;
  }
  return result;
}

for(const [i,id] of ids.entries()){
  const seen = new Set();
  for(let pose=0;pose<frames;pose++){
    const sprite = draw(id,pose);
    seen.add(sprite.join(','));
    for(const shadow of [0,1]){
      const index=(i+ids.length*shadow)*frames+pose;
      const x0=index%cols*W*scale, y0=Math.floor(index/cols)*H*scale;
      for(let y=0;y<H*scale;y++)for(let x=0;x<W*scale;x++){
        const c=sprite[Math.floor(y/scale)*W+Math.floor(x/scale)];
        if(c)atlas.data.writeUInt32BE((shadow?0x09203a:c)*256+255,4*((y0+y)*atlas.width+x0+x));
      }
    }
  }
  assert.equal(seen.size,frames,'Repeated animation frame: '+fish[id].name);
}
const target=path.join(app,'assets/angler/swimmers.png');
if(process.argv.includes('--check')){
  const saved=PNG.sync.read(fs.readFileSync(target));
  assert(saved.width===atlas.width && saved.height===atlas.height && saved.data.equals(atlas.data),'Stale fishing sprites');
}else{
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,PNG.sync.write(atlas));
}
console.log(ids.length+' catches, '+frames+' frames each, with matching underwater silhouettes');
