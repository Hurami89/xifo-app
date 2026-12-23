// Natural-history colour studies, keyed by the species ID. Each entry defines a
// profile, back, flanks, belly, fin colour and diagnostic markings. The canvas
// faces left. The tail and all fins are constructed anew on every stroke.
'use strict';
const species = {
  4289:'carp 4b4037 b5a996 e5deda 837765 scale',
  4291:'goby 703e26 c18e62 f0d7a9 c79362 goldline',
  4306:'donko 372235 956563 e1bca8 875659 mottled',
  4307:'cat 152328 47595a a3a9a6 33434a slate',
  4310:'goldfish ac350a f47b08 ffea78 f3af78 flame',
  4313:'slender 6a6b37 adb466 f4eca5 a2af8b olive',
  4315:'lung 7e3045 ed8f94 f8c6bb b45a6d rose',
  4316:'armor 45421d 999042 d5c198 605727 shield',
  4354:'trout 43363e aa8996 d7d3c9 ab9ca5 trout',
  4360:'slender 1d2f2b a1a4a0 f1f1dc 8a8073 stripe',
  4379:'trout 262739 78869d f6e1cb 766e72 salmon',
  4384:'sole 3e241b 74483a a26f52 603323 sole',
  4385:'perch 332d25 9a926d e8dfce 746855 bass',
  4399:'tuna 26273b a7a4c0 f8eceb 8d7d81 silver',
  4401:'carp 3d352e b4a38e eddfd7 938374 scale',
  4403:'puffer 674831 c49959 e0e0df 776044 blotch',
  4426:'carp 514c4a d6c8b3 f1e7db b4b2a7 koi',
  4427:'carp 725022 c99f26 ffef87 b07824 gilt',
  4428:'perch 30331d 888749 e9dda5 5d5838 bass',
  4451:'shark 242230 80818a e0dfdc 77777e silver',
  4454:'sturgeon 282531 746c76 e4d5bd 5a5559 scutes',
  4461:'bream 824038 da9d89 eee1d8 ac483d bream',
  4464:'puffer 344227 b3a469 d6b0a5 ad7976 jewel',
  4469:'cat 182522 3d504d a6b3a7 304340 slate',
  4470:'goby 423641 897d94 dae3dd 959197 ice',
  4471:'slender 141f25 4f6368 9bb2b4 263444 blade',
  4473:'crescent b43b14 f99918 fff6a1 ce492d blue',
  4477:'gar 5a5a37 9d9a71 e6debf 7b816a gar',
  4479:'bill 171422 334052 99a1a4 672f34 crimson',
  4480:'tuna 17162a 595264 b5b0a2 292542 yellowline',
  4482:'slender 193037 73a695 e6e2df 827586 stripe',
  4483:'cod 5b321a c38b41 f5e6bd 76543a tiger',
  4485:'ribbon 222935 aa6734 ffcc76 5d5057 satin',
  4500:'razor 191d25 455061 929dad 73382b dark',
  4501:'razor 191b22 566473 9b9d9e 76432f dark',
  4514:'slender 624c23 c3974b efdaa2 704225 goldline',
  4528:'perch 4c501d a8aa61 f0e7bb a19d70 bass',
  5130:'goby 6e4e36 ccaa65 fbdfc5 9c96ac check',
  5135:'chimaera 402535 985149 eac4a5 8b7773 scythe',
  5136:'donko 652d38 c67572 f2b5ae a85558 blood',
  5137:'gar 594032 a28b6f e8d8af 94775c gar',
  5138:'ghost 16161e 523f43 9d8074 584549 ghost',
  5449:'slender 1a2527 91999c ebeadf 897f78 stripe',
  5450:'tuna 15152a 4e4a5d aaa797 22233e yellowline',
  5451:'bill 191522 35414a 969c99 662b31 crimson',
  5452:'tuna 242333 a8a4be fff2e9 827678 silver',
  5454:'bream 853f3c e2a088 efe6df c05545 bream',
  5457:'sole 321e1b 72473a a27158 5f392c sole',
  5459:'carp 654d1b cda733 f7ec82 b58533 gilt',
  5460:'goby 6a4b34 c9ad64 fae0cf 91869d check',
  5461:'trout 4f363d b68da0 e1dbcd 9a8d9f trout',
  5462:'sturgeon 292534 736e7a e6dac5 665e60 scutes',
  5463:'cat 172121 425454 95a6a3 3a4448 slate'
};
// Length before the caudal fin, depth, shape of the shoulder, caudal spread.
const profiles={
  carp:[47,9.4,.77,8],goby:[48,5.6,.9,6],donko:[43,10.3,.60,9],cat:[49,7.3,.58,6],
  goldfish:[44,9.9,.73,10],slender:[49,5.3,.95,6],lung:[52,5.3,.82,4],armor:[50,8,.66,5],
  trout:[48,6.8,.82,7],sole:[50,8.9,.85,4],perch:[47,7.9,.75,7],tuna:[49,7.4,.92,10],
  puffer:[46,10.2,.77,5],shark:[48,6.1,.87,9],sturgeon:[48,7,.87,7],bream:[45,10.1,.72,8],
  crescent:[45,7.1,.9,9],gar:[51,5.3,1,5],bill:[49,6.4,.85,9],cod:[48,6.7,.83,5],
  ribbon:[46,5.7,.82,7],razor:[46,6.8,.96,6],chimaera:[53,6,.76,4],ghost:[52,5.3,.72,3],
};
const {PI,sin,cos,round,max,min,abs,sqrt,pow}=Math;
const lim=t=>max(0,min(1,t));
module.exports=function drawFish(id,pose,g){
  if(!species[id])return false;
  const [kind,dorsal,scale,belly,fin,mark]=species[id].split(' ');
  const [D,C,B,A]=[dorsal,scale,belly,fin].map(c=>parseInt(c,16));
  const {mix,noise,read,dot,line,oval,poly}=g;
  const [end,depth,taper,fan]=profiles[kind];
  const bill=kind==='bill',flat=kind==='sole',cat=kind==='cat',gar=kind==='gar',globe=kind==='puffer';
  const start=bill?14:gar?9:kind==='razor'?9:3;
  const pearl=0xfff4df, ice=0xdce5f1, ink=0x151424;
  const t=pose*PI/4, kick=sin(t),ahead=cos(t),flutter=sin(t+.9);
  const front=kind==='donko'||cat?.67:.85;
  const centre=x=>{
    const f=lim((x-start)/(end-start));
    const spine=kind==='crescent'?4.5*sin(PI*f)-2.7:kind==='lung'?1.9*sin(PI*f+1):kind==='ghost'?2.5*sin(PI*f*2):0;
    return 16+spine+(kind==='shark'||bill||kind==='tuna'?-1.5*f:0)+.75*sin(t+.2)*(1-f)+f*f*(2.25*sin(t-f*2));
  };
  function radius(x){
    const u=lim((x-start)/(end-start));
    const u2=pow(u,front);
    return (1.1+pow(max(0,sin(PI*pow(u2,.86))),taper)*(depth-1.1))*(1+.024*ahead);
  }
  const high=x=>centre(x)-radius(x), low=x=>centre(x)+radius(x);
  const cFin=mix(A,ink,.43),lightFin=mix(A,pearl,.32);
  // Fan rays rotate around the caudal joint and fold on the return stroke.
  const top=centre(end);
  const reach=61-2.2*(1-ahead), sweep=2.75*sin(t-2.6);
  const fork=['tuna','bill','shark','slender','crescent','trout','carp','bream'].includes(kind);
  const notch=fork?(bill||kind==='tuna'?8.5:5):.6;
  const extent=fan*(.96-.085*kick);
  for(let l=-extent;l<=extent;l+=.4){
    const u=l/extent;
    const tx=reach-(1-abs(u))**.78*notch-(fork?0:3*u*u);
    const ty=top+sweep+l*(kind==='shark'&&u<0?1.18:.95);
    const hue=mix(cFin,A,.4+.32*sin(l*4.4)+.26*cos(l*.63));
    line(end-2,top+u*2,tx,ty,hue);
    dot(tx,ty,mix(hue,lightFin,.34));
  }
  // Dorsal sail and translucent struts rise out of the spine.
  function sail(x1,x2,base,n,lean,hue,down=false){
    const roots=down?low:high;
    for(let x=x1;x<=x2;x+=.45){
      const f=(x-x1)/(x2-x1);
      const height=(.45+.55*sin(PI*pow(f,.56)))*(n-f*base);
      const u=x+lean+1.5*flutter*f;
      const y=roots(x)+(down?height:-height);
      const c=mix(mix(hue,D,.46),mix(hue,pearl,.37),.4+.26*sin(5.3*x)+.19*f);
      line(x,roots(x)+(down?-1:1),u,y,c);
      dot(u,y,mix(c,pearl,.15));
    }
  }
  if(flat||kind==='ghost'){
    sail(10,47,1,flat?2.3:1.7,2,A);
    sail(11,49,.5,flat?2.6:4,2,A,true);
  }else if(!globe){
    if(kind==='shark'||bill||kind==='tuna'){
      const a=bill?25:20;
      poly([[a-3,high(a)+3],[a+5,1.3],[a+6,5],[a+10,high(a+10)+2]],bill?0x6f343b:cFin);
      for(let n=0;n<6;n++)line(a+4.8,2+n*.65,a-1+n*1.5,high(a)+1,mix(A,D,.15+n*.10));
      line(a-3,high(a)+1,a+5,2,lightFin,.82);
      sail(35,39,2,3.5,2,A);
      for(let x=41;x<end;x+=3)line(x,high(x)+1,x+2,high(x)-1.7,mix(A,B,.38));
    }else if(kind==='cod'||kind==='perch'||kind==='sturgeon'||kind==='goby'){
      sail(14,23,2,4.5,2,A);sail(26,38,1,3.4,1.9,A);
    }else if(kind==='ribbon'){
      sail(13,41,3,5.4,4.2,0x5f7b89);
    }else if(kind==='chimaera'){
      sail(9,25,4,7,2,0xbf705b);
    }else if(!cat&&kind!=='lung'){
      sail(15,kind==='donko'?36:30,2,kind==='bream'||kind==='goldfish'?3.6:4.9,3,A);
    }
    if(kind==='armor'||kind==='chimaera')line(16,high(16),29,2,lightFin);
    sail(31,38,1.2,3.1,2,A,true);
    sail(16,20,2,4,3+kick,mix(A,B,.36),true);
  }else sail(33,38,1.5,4,2,A);
  if(bill||gar||kind==='razor'){
    const y=centre(start);
    const billColor=bill?0xa33a31:gar?0x9b9262:0x805546;
    poly([[1,y-1],[start+4,y-3],[start+6,y+2]],mix(D,billColor,.7));
    line(1,y-1,start+3,y-2,mix(billColor,pearl,.35));
    line(4,y,start+2,y+1,D);
  }
  // Sculpt the cross section with a directional highlight, warm belly bounce,
  // staggered rows of scales and a narrow moving stripe of reflected light.
  const shoulder=start+(end-start)*.24;
  const shine=shoulder+6+sin(t+.52)*3;
  for(let x=start;x<=end;x++){
    const mid=centre(x),r=radius(x);
    const u=(x-start)/(end-start);
    for(let y=Math.ceil(mid-r);y<=mid+r;y++){
      const v=(y-mid)/r;
      const n=noise(x,round(y-mid));
      const bodyLight=lim(.89-abs(v+.06)*.93);
      const fade=lim((u-.54)/.54);
      let c=mix(D,C,lim(.87+v*.90));
      if(v>0)c=mix(C,B,lim(v*1.7));
      if(x>shoulder-1&&u<.94){
        const m=sin(u*29+v*.85),a=cos(u*48-v*4);
        if(mark==='koi'){
          const cloud=sin(u*26+v*2)+sin(u*13+v*3)+n*.45;
          if(cloud>0&&v<.34)c=mix(c,0x9a3c16,.8);
          if(a>.52&&m<.85&&v<.46)c=mix(c,0x231d23,.9);
        }
        if(mark==='tiger'||mark==='check'||mark==='blotch'||mark==='mottled'){
          if(m+.38*a+n*.34>.36&&v<.21+.22*a)c=mix(c,mark==='check'?0xfad36f:D,mark==='blotch'?.94:.72);
          if(mark==='blotch'&&a>.3&&v<-.23)c=mix(c,pearl,.48);
        }
        if(mark==='gilt'||mark==='scale'||mark==='bream'||mark==='blood'||mark==='shield'||mark==='jewel'){
          const row=round((y-mid)/2),scale=((x+row*2)%4);
          c=mix(c,scale===0?D:scale===1?B:C,(mark==='gilt'?.28:.16)*(1-.5*abs(v)));
          if(mark==='jewel')c=mix(c,sin(32*u-v*2)>.3?0xb44e79:0xbfc538,.46);
          if(mark==='shield'&&a>.52)c=mix(c,0x584924,.57);
        }
        if(mark==='trout'||mark==='salmon'){
          if(v<.23&&n>.82)c=mix(c,0x2e2028,.76);
          if(abs(v-.05)<.23)c=mix(c,mark==='salmon'?0xafa2a4:0xdf8cc2,.4);
        }
        if(['ice','goldline','stripe','bass','yellowline','satin','gar','scutes','olive'].includes(mark)){
          const k=mark==='bass'?.21:.115;
          const hue=mark==='bass'?D:mark==='yellowline'?0xb99d35:mark==='satin'?0xff8528:mark==='stripe'?0x516950:mark==='olive'?0xb7c24b:pearl;
          if(abs(v+(mark==='satin'?-.25:.07))<k+.065*n)c=mix(c,hue,mark==='bass'?.79:.66);
          if(mark==='gar'&&n>.72)c=mix(c,D,.64);
          if(mark==='scutes'&&v<0&&x%4===0)c=mix(c,B,.49);
        }
        if(mark==='crimson'&&v<.23&&m>.72)c=mix(c,0x719196,.20);
        if(mark==='sole')c=mix(c,D,.35+.18*a);
        if(mark==='blue'&&v<-.55)c=mix(c,0x2c309a,.9);
        if(mark==='ghost'&&x>40&&x%7<2)c=mix(c,0xecd9c6,.65);
      }
      if(kind==='goldfish') c=mix(c,0xffb110,bodyLight*.45);
      const spec=lim(1-abs(x-shine)/11)*lim(1-abs(v-.17)/.52);
      const glint=lim(1-abs(x-shine-3*v)/4)*lim(1-abs(v-.13)*2.6);
      const bright=spec*.27+glint*.25+noise(x,round(y-mid))*bodyLight*.11;
      c=mix(c,mark==='gilt'||mark==='flame'?0xffeb65:ice,bright);
      c=mix(c,ink,lim(fade*.39+max(0,abs(v)-.64)*1.1+max(0,.17-u)*1.35));
      if(bodyLight>.26)c=mix(c,n>.5?pearl:D,abs(n-.5)*.28);
      if(y===Math.ceil(mid-r))c=mix(c,ink,.45);
      if(y===Math.floor(mid+r))c=mix(c,cFin,.49);
      dot(x,y,c);
    }
  }
  // Operculum, pectoral fin and eye. Fins pivot where the gill plate ends.
  const gill=round(shoulder),gy=centre(gill),rr=radius(gill);
  if(!flat){
    if(kind==='shark'){
      for(let i=0;i<4;i++)line(gill+i*2,gy-2,gill+1+i*2,gy+2,D,.86);
    }else for(let v=-.68;v<.69;v+=.095){
      const x=gill-abs(v*v)*5+bend(v),y=gy+v*rr;
      dot(x,y,D,.68);dot(x-1,y,B,.6);
    }
    const finX=gill+1,finY=gy+.9;
    const finLen=(bill||kind==='shark'||kind==='chimaera')?13:9;
    for(let k=0;k<6;k++){
      const slope=finY+1.3+.98*k+flutter*1.6;
      const u=finX+finLen-k*.78+1.1*kick;
      line(finX,finY+k*.35,u,slope,mix(cFin,lightFin,k%2?.35:.59),.86);
    }
    line(finX,finY,finX+finLen+kick,finY+1.3+flutter*1.6,lightFin,.95);
  }
  const eyeX=round(start+(gill-start)*.52),eyeY=round(centre(eyeX)-radius(eyeX)*.32);
  const ring=kind==='perch'||mark==='gilt'||kind==='goby'?0xc3a860:mix(A,pearl,.58);
  oval(eyeX,eyeY,2.1,2,D);
  oval(eyeX,eyeY,1.6,1.55,ring);
  oval(eyeX,eyeY,1.05,1.05,ink);
  dot(eyeX-1,eyeY-1,0xf9f7df);
  if(!bill&&!gar){
    const y=centre(start);
    line(start,y,start+4,y+1,D);
    line(start+1,y+1,start+4,y+2,mix(C,pearl,.47));
  }
  if(kind==='carp'||cat||kind==='sturgeon'){
    for(let i=0;i<(cat?2:1);i++){
      const y=centre(start)+2,dx=cat?11:5,dy=cat?7+i*3:4;
      line(start+2,y,start+3,y+dy*.62,cFin);
      line(start+3,y+dy*.62,start+dx+i*4,y+dy+kick,lightFin);
      if(cat)line(start+2,y+2,start+8,y+dy+kick+1,C);
    }
  }
  if(kind==='trout'||kind==='tuna'||mark==='gilt'||kind==='carp'||kind==='perch'){
    for(let i=0;i<5;i++){
      const x=round(shine+2*i-4),y=round(centre(x)-sin(i*2+t)*2);
      if(read(x,y))dot(x,y,mix(read(x,y),pearl,.58));
    }
  }
  return true;
};
function bend(v){return .6*sin(PI*v);}
