// Marine invertebrates. The mantle, shell, limbs and moving parts are drawn
// separately so an undulating arm doesn't stretch the whole animal.
'use strict';
const {sin,cos,sqrt,round,max,min,PI,atan2,abs,hypot}=Math;
const tau=2*PI;
const clamp=z=>min(1,max(0,z));

module.exports=function marine(id,frame,g) {
  const {mix,noise}=g;
  const p=frame*tau/8, kick=sin(p), lift=cos(p);
  const dot=(x,y,c)=>{
    x=round(x);y=round(y);
    if (x>0&&x<63&&y>0&&y<31) g.dot(x,y,c);
  };
  const tone=(low,mid,hi,t)=>t<.5?mix(low,mid,clamp(2*t)):mix(mid,hi,clamp(2*t-1));
  const glint=(n,width=1)=>Math.exp(-n*n/width);
  const grain=(x,y)=>noise(round(x)+72,round(y)+72)-.5;
  function surface(cx,cy,rx,ry,shade) {
    for(let j=0;j<=2*ry+1;j++)for(let i=0;i<=2*rx+1;i++){
      const x=round(cx-rx)+i,y=round(cy-ry)+j;
      const u=(x-cx)/rx,v=(y-cy)/ry,a=u*u+v*v;
      if(a<=1)dot(x,y,shade(u,v,sqrt(1-a),grain(x-cx,y-cy),x,y));
    }
  }
  function bead(x,y,rx,ry,lo,mid,hi) {
    surface(x,y,rx,ry,(u,v,z,n)=>tone(lo,mid,hi,.55*z-.31*v-.09*u+.15*n+.32*glint(v+.46,.044)*z));
  }
  // Curved tapered arm, with a light edge along its back.
  function arm(x,y,tipX,tipY,bow,width,base,rim,wiggle=0,phase=0) {
    const n=Math.ceil(hypot(x-tipX,y-tipY)*2+abs(bow)*2+8);
    for(let i=n;i>=0;i--){
      const f=i/n,dx=x+(tipX-x)*f,dy=y+(tipY-y)*f+bow*4*f*(1-f)+wiggle*f*sin(5*f+phase);
      const r=round(width*(1-f));
      for(let j=-r;j<=r;j++)dot(dx,dy+j,mix(base,rim,clamp((r-j)/(2*r+1)*.89+.2+.19*sin(7*f+phase))));
    }
  }

  if([4304,4361,5455].includes(id)){
    // Coiled pearly shell with a scalloped growth lip. Tentacles lead.
    const cx=40,cy=14.5+lift*.78;
    for(let i=0;i<9;i++){
      const a=p+i*.8;
      arm(28,cy+3+i*.6,5+i%4*2,cy-3+i*1.8,-4+sin(a)*2,1.1,0x504353,0xd5ddeb,2.7,a);
    }
    surface(cx,cy,16,13,(u,v,z,n)=>{
      const r=hypot(u,v),a=atan2(v,u),coil=a+7.6*Math.log(r+.055);
      const stripe=sin(16*a+6*r+1.2*sin(2*a));
      const twirl=glint(sin(.5*coil),.16);
      const light=.27+.42*z-.22*v+.21*stripe-.36*twirl+.18*n;
      const shell=tone(0x493126,0xb2a36d,0xfffbed,light);
      return mix(shell,0xbdf8e8,glint(u-.65,.04)*clamp(-v)*.55);
    });
    surface(23,cy+4,9,6,(u,v,z,n)=>tone(0x443a22,0x9c9747,0xfff5b6,
      .17+.5*z-.2*v+.22*sin(13*v+4*u)+n*.14));
    bead(20,cy+5,1.7,1.5,0x161220,0x5e4c35,0xfff3d8);
    dot(20,cy+5,0x161220);dot(19,cy+4,0xffffff);
    return true;
  }

  if(id===4317||id===5133){
    // Trilobite skirt and the prow of the much longer sea scorpion.
    const bug=id===4317,mid=bug?0xb5742d:0xa24c2e,low=bug?0x382517:0x341912;
    const cx=bug?32:34,cy=14+lift,rx=bug?17:21;
    for(let j=0;j<10;j++){
      const x=17+3*j,bend=sin(p-.87*j);
      arm(x,cy+1,x+3+4*bend,cy+11+2*cos(p-.87*j),2,1.7,low,0xffb965);
    }
    for(const s of [-1,1])arm(18,cy+1,3,cy+s*9,-s*5,1,low,0xf1c280,2,p+s);
    surface(cx,cy,rx,bug?10:8,(u,v,z,n)=>{
      const rib=.20*cos((u-.14*v*v)*33);
      return tone(low,mid,0xffdb8d,.05+.59*z-.23*v+rib+.12*n+(bug?.22*glint(v,.11):0));
    });
    bead(17,cy,8,bug?7:8,low,mid,0xffbe74);
    bead(14,cy+1,bug?2:3,bug?2:3,0x211723,0x2d3037,0xaddade);
    dot(13,cy,0xeaf4ff);
    if(!bug)for(const s of [-1,1])arm(52,cy,60,cy+5*s+kick*4,-s*1.5,4,low,mid);
    return true;
  }

  if(id===4318){
    const cx=32,cy=16;
    for(let j=0;j<72;j++){
      const a=tau*j/72+.07*sin(p+j*2),r=10+5*noise(j,3);
      arm(cx,cy,cx+r*1.18*cos(a),cy+r*sin(a),.5,1.3,0x310d20,j%4?0xaf3a5e:0xed91a5);
    }
    surface(cx,cy,12,11,(u,v,z,n,x,y)=>tone(0x280d20,0x821530,0xe97ca1,
      .09+.44*z-.29*v+.39*n+.21*cos(11*atan2(v,u)+z*5)+.1*sin(p+.45*x+y)));
    return true;
  }

  if([4383,4472,5453].includes(id)){
    const lo=0x2e1416,mid=id===4472?0x71311d:0x981f11,hi=id===4472?0xdf8b5b:0xff9871;
    const cy=16+lift*.7;
    // Segmented abdomen curls, paddles stroke out of phase on either side.
    const tail=j=>cy+kick*j*j*.095;
    for(const s of [-1,0,1])arm(50,tail(5),60,tail(7)+s*5,-s*1.6,3,lo,hi);
    for(let j=6;j>=0;j--)bead(34+j*3,tail(j),3.2,5.9-.49*j,lo,mid,hi);
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const x=23+j*3;
        arm(x,cy+s*2,x+6+sin(p-j)*3,cy+s*(10+1.4*cos(p-j)),s*2.7,1.25,lo,hi);
      }
      const f=sin(p+s*.32);
      const y=cy+s*(8+f*1.4),x=12+f*1.6;
      arm(27,cy+2*s,x,y,3*s,2.7,lo,mid);
      bead(20,y-s,2.6,1.9,lo,mid,hi);
      // Outer claw curves inward. The shorter opposing jaw closes on the beat.
      arm(x,y+2*s,2,y-1.5*s,1.7*s,2.4,lo,hi);
      arm(x,y-s,4,y-s*(3.7+lift*1.4),-.7*s,1.9,lo,hi);
      bead(x+2,y,4.8,3.9,lo,mid,hi);
      arm(20,cy,3,cy+2*s,-1.8*s,1,lo,0xe49362,1.5,p);
    }
    bead(27,cy,11,7.6,lo,mid,hi);
    for(let j=0;j<3;j++){
      arm(32+2*j,cy-4,32+2*j,cy+4,0,1,lo,0x94341d);
      dot(31+2*j,cy-4,hi);
    }
    arm(19,cy,13,cy,.25,1.25,lo,hi);
    for(const s of [-1,1]){
      bead(19,cy+s*3,1.8,1.5,0x140e19,0x441523,0xffecba);
      dot(18,cy+s*3-1,0xfff2ca);
    }
    return true;
  }

  if(id===4443||id===5447){
    // The bell contracts transversely, then trails its filaments on the return.
    const cy=15+lift*1.1,width=13-1.3*kick,height=11+1.8*kick;
    for(let i=0;i<13;i++){
      const a=p-i*.51;
      arm(23,cy+(i-6)*height*.1,58-abs(i-6)*1.75,cy+(i-6)*1.44,
        2.6*cos(a),i%3?.75:1.8,0x111444,i%3?0x2b4ea7:0x4775dd,2.8,a);
    }
    surface(20,cy,width,height,(u,v,z,n)=>{
      const flute=.17*sin(15*v+3*u+sin(p))+glint(v+.3+u*.32,.04)*.31;
      return tone(0x101441,0x204ce4,0x96f9ff,.27+.26*z-.26*v-.22*u+flute+n*.10);
    });
    for(let j=0;j<7;j++)bead(28+2*sin(j*.54),cy+(j-3)*height*.255,2.6,1.78,0x12154d,0x273cab,0x63baff);
    return true;
  }

  if([4474,5128,5448].includes(id)){
    const big=id===4474;
    const lo=big?0x503336:0x3a3034,mid=big?0xba907c:0x9e7664,hi=big?0xffefe6:0xffe1b7;
    const cy=16+lift*1.2,head=big?33:42;
    for(let i=0;i<10;i++){
      const a=p+i*.72,long=i===0||i===9;
      const x=long?60:head+(big?16:9)+4*sin(i*3);
      arm(head,cy+(i-5)*.77,x,cy+(i-4.5)*(big?2:1.3),long?3*sin(a):3*cos(a),
        long?1.3:2.4,lo,hi,big?3.7:2.2,a);
    }
    // Side fins articulate at the mantle seam.
    for(const s of [-1,1]){
      const spread=(big?10:5)+s*1.5*kick;
      for(let x=5;x<23;x++){
        const u=(x-5)/18;
        const reach=spread*(u<.56?u/.56:(1-u)/.44);
        for(let j=0;j<=reach;j++)dot(x,cy+s*j,tone(lo,mid,hi,.22+.38*u+.28*j/spread+.1*grain(x,j)));
      }
    }
    for(let x=3;x<head;x++){
      const u=(x-3)/(head-3);
      const r=(big?7.3:5.4)*Math.pow(sin(u*2.75),.72)*(1+.08*kick);
      for(let y=-Math.floor(r);y<=r;y++){
        const v=y/max(1,r);
        const b=.21+.38*sqrt(1-v*v)-.19*v+.35*glint(v+.23,.065)+grain(x,y)*.13;
        dot(x,cy+y,mix(tone(lo,mid,hi,b),0x46526b,big?0:.53*(1-u)));
      }
    }
    bead(head,cy,4.2,4.6,lo,big?mid:0xb8572a,hi);
    bead(head-1,cy-1,1.6,1.5,0x211726,0x3c3035,0xffdeb0);
    dot(head-2,cy-2,0xfff8ed);
    return true;
  }

  if([4484,5456,5131].includes(id)){
    const red=id===5131,cy=16+lift*.78,rx=red?15:19;
    const lo=red?0x591322:0x211c1a,mid=red?0xbf3236:0x635349,hi=red?0xffbba8:0xb29a78;
    // The lip opens slightly on the trailing side. Irregular concentric growth rings.
    bead(32,cy+2,rx,10,lo,mid,hi);
    surface(32,cy-1-.7*kick,rx,11,(u,v,z,n)=>{
      const d=hypot(u*.9,v+.83);
      const ridges=sin(d*30+1.3*n+cos(7*u))*(red?.06:.16);
      return tone(lo,mid,hi,.08+.52*z-.18*u-.19*v+ridges+.21*n+.36*glint(u+.42+.25*kick,.024)*z);
    });
    bead(32,cy-10,4,2.3,lo,mid,hi);
    return true;
  }
  return false;
};
