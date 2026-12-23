// Animation cells on Fishing's 240x126 grid. Run node art/make_tides.cjs [--check].
// Independent of assets/lakes and assets/px, which also feed the 3DS importer.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('pngjs');
const root=path.join(__dirname,'../assets/angler'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(root,{recursive:true});
const TAU=2*Math.PI,clamp=n=>Math.max(0,Math.min(1,n));
function sheet(name,w,h,columns,rows,scale,draw){
  const width=w*columns*scale,height=h*rows*scale;
  assert(width<=2048&&height<=2048);
  const data=Buffer.alloc(width*height*4);
  for(let i=0;i<columns*rows;i++){
    const x0=i%columns*w,y0=Math.floor(i/columns)*h;
    let state=19193;
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    function put(x,y,color,a=1){
      x=Math.round(x);y=Math.round(y);
      if(x<0||y<0||x>=w||y>=h||a<=0)return;
      const rgba=parseInt(color,16)*256+Math.round(clamp(a)*255);
      for(let j=0;j<scale;j++)for(let k=0;k<scale;k++)
        data.writeUInt32BE(rgba,4*(((y0+y)*scale+j)*width+(x0+x)*scale+k));
    }
    const bar=(x,y,n,c,a)=>{for(let b=0;b<Math.round(n);b++)put(x+b,y,c,a)};
    const ellipse=(cx,cy,rx,ry,c,a)=>{for(let y=Math.floor(-ry);y<=ry;y++)for(let x=Math.floor(-rx);x<=rx;x++)
      if((x/rx)**2+(y/ry)**2<=1.02)put(cx+x,cy+y,c,a)};
    draw({i,put,bar,ellipse,rand,w,h});
  }
  const file=path.join(root,name+'.png');
  if(check){
    const got=PNG.sync.read(fs.readFileSync(file));
    assert(got.width===width&&got.height===height&&got.data.equals(data),'Rebuild '+name);
  }else fs.writeFileSync(file,PNG.sync.write({width,height,data}));
}
// Wind ripples have two speeds. Spacing, contrast and stroke length grow towards shore.
sheet('tides',240,64,4,4,2,({i,bar,put,rand})=>{
  const a=i*TAU/16;
  for(let j=0;j<155;j++){
    const d=rand(),y=2+Math.round(60*d*d),x=rand()*240;
    const z=TAU*rand()+a*(rand()<.25?2:1), lit=.5+.5*Math.cos(z);
    const s=2+rand()*d*11, n=Math.round(s*(.35+.65*lit)),u=x+(2+3*d)*Math.sin(z);
    bar(u-2,y+1,n+2,'0a3a58',.12+.24*(1-lit));
    bar(u,y,n,'9ef1ee',.05+.41*lit*lit);
    if(lit>.8&&j%3===1)bar(u+1,y,1+Math.floor(s/3),'f6ffff',(lit-.8)*3.9);
    if(lit>.95&&j%11===1){put(u+1,y-1,'d5ffff',.75);put(u+1,y+1,'d5ffff',.64)}
  }
});
// Broken shafts of light. Choose moon, sun or sunset independently of the waterline.
sheet('path',88,64,8,6,2,({i,bar,rand})=>{
  const a=i*TAU/16;
  const [rim,center]=[['86cbff','e8fcff'],['9decec','fffee2'],['ff9e61','ffedb2']][i>>4];
  for(let j=0;j<98;j++){
    const d=rand(),y=1+59*d*d,v=rand()*TAU+a;
    const w=(3+rand()*10)*(1.1-d*.48)*(.7+.3*Math.sin(v));
    const x=44-w/2+(rand()+rand()-1)*(12+25*d)+Math.sin(v)*(1+d*4);
    const opacity=(1-d*.8)*(.55+.45*Math.cos(v));
    bar(x-1,y,w+3,rim,opacity*.46);
    bar(x,y,w,center,opacity*.84);
  }
});
// Brass reel, red float, crowned splash, sun, moon, bright catch flare, and hook cue.
sheet('rig',48,32,8,6,4,({i,put,bar,ellipse,rand})=>{
  const gold='ffcb66',cream='fff5bd',ink='14192e',edge='713d28',white='ffffff';
  if(i<8){
    const a=i*TAU/8;
    for(const [r,c] of [[8,ink],[7,edge],[6,gold],[5,ink],[4,'296580'],[3,'143048']])ellipse(24,16,r,r,c);
    bar(21,10,6,cream);bar(22,22,5,'bc7032');
    for(let d=0;d<4;d++)for(let j=2;j<=4;j++)put(24+Math.cos(a+d*TAU/4)*j,16+Math.sin(a+d*TAU/4)*j,'87c3c0');
    for(let j=2;j<=8;j++){put(24+Math.cos(a)*j,17+Math.sin(a)*j,ink);put(24+Math.cos(a)*j,16+Math.sin(a)*j,gold)}
    ellipse(24,16,2,2,edge);ellipse(24,16,1,1,cream);
    const x=24+Math.cos(a)*8,y=16+Math.sin(a)*8;
    ellipse(x,y,2,2,ink);ellipse(x,y,1,1,'e29547');put(x,y-1,cream);
  }else if(i<24){
    // A displaced rim spreads radially. Two sheets of spray climb and fall behind it.
    const t=(i-8)/16,alpha=clamp(2.2-2.4*t);
    for(let j=0;j<18;j++){
      const v=(j%2?-1:1),u=(.5+rand()*.5)*t;
      const x=24+v*(2+17*u),y=22-4*(15+rand()*9)*u*(1-1.23*u);
      if(y>22)continue;
      const r=Math.max(.65,2.1-t*2.4);
      ellipse(x,y+1,r,r+1,'44b7d4',alpha*.9);
      ellipse(x,y,r,1.1*r,'b5faff',alpha);
      put(x,y-1,white,alpha);
    }
    for(let k=0;k<84;k++){
      const a=k*TAU/84;
      if(Math.cos(a*5+t*6)>.87)continue;
      const x=24+Math.cos(a)*(5+t*18),y=22+Math.sin(a)*(1+t*5);
      bar(x,y+1,2,'197d9f',alpha*.7);bar(x,y,2,k%4?white:'a8f3ff',alpha);
    }
  }else if(i<32){
    const a=(i-24)*TAU/8;
    for(let b=0;b<14;b++){
      const r=b<4?1:b<11?3:1;
      const x=24+Math.sin(a)*Math.max(0,8-b)*.25;
      bar(x-r,8+b,2*r+1,ink);
      if(b!==0&&b!==13)bar(x-r+1,8+b,2*r-1,b===2?cream:b<=7?'f53c36':b===10?gold:'fff6d9');
    }
    bar(22,12,5,ink);bar(22,18,5,ink);bar(23,13,2,'ffb784');put(23,14,white);
  }else if(i<35){
    const moon=i===32,warm=i===34;
    for(let r=16;r>=7;r-=2)ellipse(24,16,r,r,moon?'abcfff':warm?'ffb24f':'fff9bd',.04+(.31*(16-r)/9));
    ellipse(24,16,6,6,moon?'9fd5ff':warm?'ffcb5a':'ffeca5');
    ellipse(24,15,5.6,5.5,moon?'e0f4ff':'fffce0');
    if(moon){bar(21,13,2,'bddcfa');bar(22,14,2,'c6e0ff');bar(25,18,3,'a4cbfb');put(24,17,'b9deff')}
    if(warm)for(let k=0;k<3;k++)bar(17,17+k*2,14,'ff9167',.74);
  }else if(i<43){
    const t=(i-35)/8, r=1+Math.round(5*Math.sin(Math.PI*t));
    ellipse(24,16,r+1,r+1,'ffc63b',.28);
    bar(24-r,16,r*2+1,gold);for(let y=-r;y<=r;y++)put(24,16+y,cream);
    ellipse(24,16,r*.5,r*.5,cream);bar(23,16,3,white);
  }else if(i<45){
    const c=i===43?'ff754b':gold;
    for(let j=0;j<(i===43?1:2);j++){
      const x=i===43?24:20+j*8;
      for(let y=0;y<14;y++){
        if(y===10)continue;
        const r=y<7?3:2;bar(x-r,8+y,r*2+1,ink);
        if(y&&y!==9&&y!==11&&y!==13)bar(x-r+1,8+y,r*2-1,y<3?cream:c);
      }
      bar(x-1,20,3,c);
    }
  }else{
    for(let y=0;y<4;y++)for(const s of [-1,1])bar(24+s*(8+4*y+i-45)-3,14+y,5,'cffcfc',.78-y*.13);
  }
});
console.log(check?'Fishing layers verified':'Fishing layers generated');
