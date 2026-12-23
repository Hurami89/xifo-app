'use strict';

// Small creatures on the 64×32 fishing grid. Draw muscles, shells and fins at
// each pose so the contours and markings stay together when the animal turns.
const {cos,sin,PI,abs,sqrt,max,min,round,pow}=Math;
const sat=t=>min(1,max(0,t));
const black=0x10121b, pearl=0xfff4da;

module.exports=function creatures(id,frame,g) {
  const {dot,line,mix,noise}=g;
  const phase=frame*PI/4, kick=sin(phase), lag=cos(phase);
  const shade=(color,t)=>t<0?mix(color,black,sat(-t)):mix(color,pearl,sat(t));
  const grain=(x,y)=>noise(round(x),round(y))-.5;

  // Round forms, lit from above the left shoulder. Clip texture coordinates
  // to each part, rather than resampling a different pattern every frame.
  function dome(x,y,rx,ry,c,tilt=0,pattern=null) {
    x=round(x); y=round(y);
    const a=cos(tilt),b=sin(tilt),l=abs(a*rx)+abs(b*ry),h=abs(b*rx)+abs(a*ry);
    for(let j=-Math.floor(h); j<=h; j++)for(let i=-Math.floor(l);i<=l;i++){
      const u=(a*i+b*j)/rx,v=(a*j-b*i)/ry;
      const r2=u*u+v*v;
      if(r2>1)continue;
      const n=sqrt(1-r2),s=(n-.78)*.83-.33*v-.12*u+grain(i+90,j+60)*.16;
      const color=pattern?pattern(i,j,u,v):c;
      dot(x+i,y+j,shade(color,s+.29*pow(max(0,1-3*(u+.27)**2-5*(v+.35)**2),3)));
    }
  }
  // A jointed, tapering stroke for toes, feelers and supple tails.
  function cord(points,r0,r1,c,lit=.2){
    const steps=points.length-1;
    for(let j=0;j<steps;j++){
      const [x0,y0]=points[j],[x1,y1]=points[j+1];
      const length=max(1,round(2*Math.hypot(x1-x0,y1-y0)));
      for(let i=0;i<=length;i++){
        const f=i/length,t=(j+f)/steps;
        const r=r0+(r1-r0)*t;
        const x=x0+(x1-x0)*f,y=y0+(y1-y0)*f;
        if(r<1){dot(x,y,shade(c,lit*.6));continue;}
        for(let u=-Math.floor(r);u<=r;u++)for(let v=-Math.floor(r);v<=r;v++)
          if(u*u+v*v<=(r+.18)**2)dot(x+u,y+v,shade(c,lit-.33*v/r-.53*(u*u+v*v)/(r*r)));
      }
    }
  }
  // Delicate radial bones with alternating darker translucent membranes.
  function fan(x,y,rim,c,edge,rayCount=10) {
    const n=rim.length-1;
    for(let i=0;i<=rayCount*8;i++){
      const f=i/(rayCount*8), seg=min(n-1,Math.floor(f*n)),a=f*n-seg;
      const dx=rim[seg][0]*(1-a)+rim[seg+1][0]*a-x;
      const dy=rim[seg][1]*(1-a)+rim[seg+1][1]*a-y;
      const len=Math.ceil(Math.hypot(dx,dy)*1.5);
      const rib=cos(f*2*PI*rayCount);
      for(let j=0;j<=len;j++){
        const t=j/len;
        const col=mix(c,edge,pow(t,1.45));
        dot(x+dx*t,y+dy*t,shade(col,.17*rib-.2+.16*sin(PI*t)+.09*grain(i,j)));
      }
    }
  }
  function eye(x,y,c=0xd1a15e){
    x=round(x);y=round(y);
    dome(x,y,1.8,1.65,c);
    dot(x,y,black); dot(x+1,y,black); dot(x-1,y-1,pearl);dot(x,y+1,mix(c,pearl,.26));
  }

  if(id===2216){
    // Marimo filaments lift in the current. A soft yellow-green patch travels
    // over the moss as the little ball rolls.
    const c=0x498144;
    for(let i=0;i<84;i++){
      const a=i*PI/42,r=11.3+1.9*noise(i,4);
      line(32+cos(a)*10,16+sin(a)*10,32+r*cos(a)+sin(phase+a*3),16+r*sin(a),shade(c,-.27-.3*sin(a)));
    }
    dome(32,16,12,11.7,c,0,(i,j,u,v)=>{
      const glint=sat(1-1.7*((u-.37*kick)**2+(v+.35-.16*lag)**2));
      return shade(mix(c,0xbce976,glint*.72),grain(i+17,j+11)*.55);
    });
    for(let i=0;i<27;i++){
      const a=2.4*i,r=sqrt(i)*1.9;
      dot(32+cos(a)*r,16+sin(a)*r,0xd5ff86,.18+.22*(1+sin(phase+i)));
    }
    return true;
  }

  if([4288,4481,4429,5458].includes(id)){
    const dark=id===4429||id===5458;
    const c=dark?(id===4429?0x46332d:0x48342c):(id===4288?0x956448:0x875b40);
    const width=dark?3.6:4.1;
    let tailY;
    for(let x=60;x>=8;x--){
      const t=(x-8)/52;
      const y=16+(dark?1.18:1)*((5.8+2.6*t)*sin(t*PI*2.04-phase)*(.45+.6*t)-1.5*sin(t*PI))+
        (dark?0:1.7*sin(t*PI*2));
      const r=width*pow(1-t,.43)+.48;
      const band=cos(t*PI*19);
      if(tailY!=null)line(x+1,tailY,x,y,c);
      tailY=y;
      for(let j=-Math.floor(r);j<=r;j++){
        const v=j/r;
        const strip=dark?.055*band:.19*cos(t*PI*19+v)+.055*max(0,band);
        const col=mix(c,dark?0x997a51:0xeac492,sat(v+.05)*.51);
        dot(x,y+j,shade(col,.12-.56*v*v-.1*v+strip+.12*grain(x,j+9)));
      }
      if(dark&&t>.11&&t<.9)dot(x,y-r-.7,shade(c,.03),.78);
    }
    const y=16-(dark?1.18:1)*2.61*kick;
    dome(9,y,5.8,3.67,c,-.09);
    line(4,y+1,10,y+1.7,shade(c,-.4));line(5,y+2,9,y+2,shade(c,.28));
    eye(7,y-1,0xc48d46);
    fan(12,y+1,[[18,y+2],[17,y+4+lag],[14,y+4]],shade(c,-.31),shade(c,.1),4);
    return true;
  }

  if([4290,5465,4515].includes(id)){
    const brown=id===4515, c=brown?0x937249:0xc35520;
    const limb=shade(c,-.15),tip=shade(c,.17);
    const spotted=(i,j,u,v)=>mix(c,brown?0x574940:0x813426,noise(30+Math.floor(i/2),30+Math.floor(j/2))>.79?.6:.02);
    function leg(side){
      const s=side===1?1:-1,q=(1+sin(phase+side*.37))/2;
      const hip=[37,16+2*s],knee=[34+8*q,16+9*s],heel=[45+8*q,16+s*(4+2*lag)];
      cord([hip,knee],4,2.8,shade(c,-.2));
      cord([knee,heel],2,1.65,limb);
      const foot=[heel[0]+1+2*q,heel[1]+s*3];
      cord([heel,foot],1.3,.8,tip);
      for(let j=-1;j<=1;j++)line(...foot,foot[0]+4,foot[1]+s*(j*2+.6),tip);
      dome((hip[0]+knee[0])/2,(hip[1]+knee[1])/2,6,3.9,c,s*(1.36-q*.67),spotted);
    }
    leg(-1);leg(1);
    cord([[21,11],[17,5],[13+lag,4]],2,.8,shade(c,-.21));
    dome(29,16,13,8.3,c,.04,spotted);
    dome(19,15,9.2,7,c,-.08,spotted);
    line(10,16,20,18,shade(c,-.46));line(12,17,19,19,shade(c,.36));
    dome(17,12,3.8,3.3,shade(c,.09));eye(16,12,0xe4ab54);dot(12,14,black);
    cord([[24,19],[25+lag,24],[19+kick*2,26]],2.4,1.1,c);
    for(let j=0;j<3;j++)line(19+kick*2,26,15+kick*2+j,25+j*2,tip);
    line(24,11,37,14,shade(c,.44),.74);
    return true;
  }

  if([4579,5125,5126].includes(id)){
    const c=id===4579?0x914220:id===5125?0x74872c:0x87973b;
    const foot=shade(c,.14);
    let tailY;
    for(let x=60;x>=24;x--){
      const t=(x-24)/36,y=16+(3+t*7)*sin(t*PI*2-phase)*(.5+t*.5);
      const r=(1-t)*3.3+.25;
      if(tailY!=null)line(x+1,tailY,x,y,c);
      tailY=y;
      for(let j=-Math.floor(r);j<=r;j++)
        dot(x,y+j,shade(c,.04-.34*(j/r)-.26*(j/r)**2));
    }
    for(let i=0;i<4;i++){
      const s=i%2?-1:1,b=i<2?-1:1,q=kick*b*s,x=i<2?17:32;
      const kx=x+b*4+q*2,ky=16+s*(6+lag*b);
      const tx=x+4*q-b,ty=16+s*10;
      cord([[x,16+s*2],[kx,ky],[tx,ty]],1.9,.7,shade(c,-.08));
      for(let m=-1;m<=1;m++)line(tx,ty,tx+m*2,ty+s*(2-abs(m)),foot);
    }
    dome(22,16,13,4.3,c,.06*kick, (i,j)=>shade(c,grain(22+i,11+j)*.34));
    dome(11,16,6.9,4.7,c);
    line(13,13,28,14+lag,shade(c,.7));
    line(27,14+lag,37,16-2.3*kick,shade(c,.34));
    for(const y of [13.5,18.5])eye(9,y,0xc89943);
    dot(6,15,black);dot(6,17,black);
    return true;
  }

  if(id===4314){
    // Curved snout, bony coronet, fanned fin and prehensile tail.
    const c=0xb9662a;
    const y=10+.8*kick;
    const coil=[];
    for(let i=0;i<=36;i++){
      const t=i/36,a=PI*(.75+2.08*t)+kick*t*.44,r=6.7*(1-.86*t);
      coil.push([45+r*cos(a),21+r*sin(a)]);
    }
    cord(coil,1.8,.4,0xb16025);
    cord([[23,y],[22,14],[26,18],[32,21],[40,25]],4.5,1.6,c);
    fan(30,16,[[34,9+lag],[39,10+kick],[38,16]],0xc6924e,0x806f3e,6);
    dome(28,17,9,5.25,c,.55,(i,j,u,v)=>shade(c,.18*cos((u+.15*v)*24)+.11));
    for(let i=0;i<5;i++)line(21+i*2,8+i*.9,23+i*2,3+i*1.45,0xc57d32);
    dome(21,y,6,5.1,0xd38d48);
    cord([[18,y],[13,y+1],[10,y+3]],2.1,.9,0xe2a14b);
    eye(19,y-1,0xebc563);line(10,y+4,12,y+3,0x7c4420);
    for(let i=0;i<9;i++)dot(21+i*2,13+i*1.23,0xf4d187);
    return true;
  }

  if([4402,5464].includes(id)){
    const c=0x913950,shell=id===4402?0x9e415f:0x84334f;
    for(const s of [-1,1])for(const x of [21,40]){
      const q=s*(x===21?1:-1);
      const ex=x+q*kick*5+(x===21?-2:4),ey=16+s*(11+q*lag*1.6);
      cord([[x,16+4*s],[ex,ey]],3.5,1.5,shade(c,-.3));
      for(let i=-1;i<=1;i++)line(ex+i,ey,ex+i*2,ey+s*1.5,0xdb926c);
    }
    cord([[46,16],[54,16+lag*2]],2,.5,0x82304b);
    dome(15,16,7.7,4,0x843141);
    dome(11,16,5.5,4.3,0x9b4254);
    eye(10,14);eye(10,18);line(6,16,10,16,0xca8271);
    dome(32,16,17.8,10.9,0xc47765);
    dome(32,16,16.8,9.7,shell,0,(i,j,u,v)=>{
      const seam=abs(((i+45+3*round(j/6))%8)-4)+abs(j%6)*.33;
      const rib=abs(abs(j)-3.7)<.6||seam<.76;
      return shade(shell,rib?-.46:.12*sin(i*.86)+.11*grain(i+23,j+19));
    });
    line(17,15,46,15,0xe39194,.56);
    return true;
  }

  if(id===4462){
    const c=0xa88758;
    cord([[40,16],[49,15+kick*2],[60,15+lag*4]],1.7,.35,0x876b46);
    for(let i=0;i<=38;i++){
      const u=i/38,x=10+i;
      const r=pow(sin(PI*u),.78)*(14-4*u);
      const flutter=sin(phase+u*4)*2.2;
      for(let j=-Math.floor(r);j<=r;j++){
        const v=j/max(1,r),y=16+j+v*v*flutter;
        const spots=grain(i,j+22)*.4+(noise(round(i/3),round(8+j/2))>.81?-.26:0);
        const ridges=.13*cos(i*.71+j*.15)*abs(v);
        dot(x,y,shade(c,.19-.17*v-.44*v*v+spots+ridges));
      }
    }
    dome(21,16,10,4.8,c,0,(i,j)=>shade(c,grain(i+23,j+9)*.31));
    eye(16,13,0xd8c777);eye(16,19,0xd8c777);line(19,15,41,15,0xd1b283,.71);
    return true;
  }

  if([4478,4580,5121,5132,5139,5141].includes(id)){
    // Three-eyed fish, butterfly, idol, flying gurnard, betta and wrasse.
    const [back,belly,fin,flare,len,depth]=({
      4478:[0x282644,0x8c7240,0x423461,0x766fb0,32,7.6],
      4580:[0x3b2945,0x9285ac,0x4e3b66,0xdb923c,31,10.5],
      5121:[0x342f24,0xf5ebc8,0x585946,0xddd447,28,9],
      5132:[0x656527,0xa8974e,0x7d8638,0x43a0ac,38,5.3],
      5139:[0x1b306b,0x293e9e,0x2e45a5,0x96388e,29,5.5],
      5141:[0x177b49,0xaee04b,0x268465,0x43c4d3,34,8.5],
    })[id];
    const lion=id===4478, idol=id===5121,fly=id===5132,betta=id===5139,wrasse=id===5141,butter=id===4580;
    const x0=betta?5:idol?16:fly?8:lion?8:10;
    const end=x0+len,y=16;
    const tail=y+kick*2.5, tip=y+sin(phase-1.1)*3.8;
    const caudal=betta?59:wrasse?56:lion?55:fly?56:52;
    const spread=betta?10.4:wrasse?8:lion?7:5;
    fan(end-4,tail,[[caudal-4,tip-spread],[caudal,tip-spread*.73],[caudal+lag,tip],[caudal-1,tip+spread*.58],[caudal-4,tip+spread]],
      fin,betta?0x663395:flare,betta?15:8);
    if(wrasse||betta){
      const c=wrasse?0x279969:0x373ba7;
      fan(x0+15,13,[[x0+8,10],[x0+15,6+lag],[x0+27,4+kick],[caudal-7,6+kick],[end,13+kick]],c,wrasse?0x4ba95c:0x5e98e0,10);
      fan(x0+11,18,[[x0+11,24],[x0+24,28+lag],[caudal-10,25+kick],[end+6,21+kick],[end,18+kick]],
        fin,wrasse?0x2fa9c7:0x953b92,13);
      if(betta)cord([[17,19],[20,24],[28,29+lag]],1.5,.3,0x6a52c3);
    }
    if(lion){
      fan(26,13,[[17,5],[29,5+lag],[43,8+kick],[39,16]],0x282038,0x646696,10);
      for(let i=0;i<9;i++){
        const x=15+i*2.5;
        const endX=x+4+i*.9+kick, endY=2+i*.54+lag;
        line(x,12,endX,endY,0x443250);line(x+1,11,endX+1,endY,0x958398);
        dot(endX,endY,0xbb9d6c);
      }
    }
    if(butter||idol){
      fan(27,12,[[26,4],[36,2+lag],[end+3,7+kick],[end-1,14]],fin,flare,9);
      fan(27,20,[[27,27],[36,28+lag],[end+1,22+kick],[end-2,17]],fin,flare,8);
      if(idol)cord([[26,9],[29,4],[36,2],[46,4+lag],[56,7+kick*3]],1.4,.43,0xfff4d7);
    }
    if(fly)fan(20,15,[[26,6],[37,2+lag],[45,4+lag],[43,10+kick],[34,13]],fin,flare,11);
    for(let i=0;i<=len;i++){
      const u=i/len,r=pow(sin(PI*pow(u,.72)),.83)*depth+1.1;
      const center=16+1.8*kick*u*u;
      for(let j=-Math.floor(r);j<=r;j++){
        const v=j/r;
        let c=mix(back,belly,sat(.53+.67*v));
        if(lion){
          if(u<.36)c=mix(c,0xcca754,.55);
          if(cos(28*u-v)>0)c=shade(c,-.35);
        }else if(butter){
          const m=u+.155*v-.075*v*v;
          if((m>.24&&m<.31)||(m>.53&&m<.61)||(m>.76&&m<.81))c=0xffeac8;
          else if(m>.81||m<.13)c=0xd88a29;
        }else if(idol){
          const m=u-.14*v;
          c=m>.7?0xbec059:0xf2ecda;
          if((m>.19&&m<.34)||(m>.52&&m<.73))c=0x211f23;
        }else if(betta){
          if(abs(v+.2)<.1)c=0x75abf2;
          if(u>.3)c=shade(c,((i+j)%3===0?.16:-.03));
        }else if(wrasse){
          c=mix(0x86bc28,u>.69?0x179fbb:0x23ad65,sat(.45-v*.64+u*.29));
          if(i>10&&j%3===0)c=mix(c,0xcee73d,.26);
        }
        const dims=.13-.52*v*v+.13*grain(i+28,j+38);
        dot(x0+i,center+j,shade(c,dims+.17*max(0,1-abs(v+.33)*5)));
      }
    }
    if(fly){
      fan(20,16,[[23,23],[32,28+lag],[42,29-kick],[45,24+lag],[41,19],[29,18]],
        0x515a26,0x8a9b40,12);
      line(32,28+lag,42,29-kick,0x56bfd1);
      line(42,29-kick,45,24+lag,0x42869f);
    }else if(lion){
      fan(19,17,[[22,24],[30,27+lag],[43,25+kick],[36,20],[28,19]],fin,0x545699,12);
      for(let i=0;i<7;i++)line(20+i,19,23+i*3.5,29-i*.7+lag,0x847795);
    }else{
      const sweep=24+kick*2;
      fan(x0+11,17,[[x0+13,21],[x0+18,sweep],[x0+21,sweep-2],[x0+18,18]],
        shade(back,-.38),wrasse?0x45c5b1:betta?0x748ecf:flare,6);
    }
    line(x0,17,x0+5,18,shade(back,-.53));
    eye(x0+6,14,wrasse?0xdbb64e:0xbc915b);
    if(lion){eye(x0+10,12);eye(x0+10,16)}
    return true;
  }
  return false;
};
