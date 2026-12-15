// Offline art packer. Use node art/pack_pixel_scenery.cjs <atlas-directory> <app-root>.
// Requires sharp (authoring only). Replaces only the scenery listed below. Runtime has no dependency on this file.
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const [input,app] = process.argv.slice(2);
if (!input || !app) throw Error('Provide the atlas directory and the destination app root');
const target = rel => path.join(app,'assets',rel);
const lakes = fs.readFileSync(path.join(app,'src/fishing/lakes.ts'),'utf8');
const scenes = {
  camps: ['valkurm','ronfaure','latheine','qufim','gustaberg','sarutabaruta'],
  wilds: ['yuhtunga','yhoator','misareaux','bibiki','konschtat','buburimu'],
  frontier: ['bhaflau','crawlers','garlaige','ssg','krt','caedarva'],
};
// Each source has three rows, two columns. Shore position is per painting. Keep the waterline
// specified by the engine rather than pushing ripples and the bobber onto the far bank.
const waters = {
  voyage: [[.61,1],[.58,24],[.58,26],[.61,53],[.52,113],[.50,227,228]],
  depths: [[.60,11],[.60,142],[.58,166],[.59,167],[.60,204],[.60,27]],
  harbors: [[.58,238,239],[.59,248],[.56,231,232],[.56,235,234,236],[.54,245,246],[.53,249]],
  tides: [[.61,242,241],[.61,240],[.58,50,48],[.59,250,57],[.47,220,221,46,47,58,59],[.48,252]],
  shores: [[.56,103],[.58,102],[.55,101],[.55,126],[.55,106],[.53,115]],
};
const atlasRow = { voyage:[0,340,681,1024],depths:[0,340,681,1024], harbors:[0,340,680,1024],tides:[0,341,681,1024],shores:[0,341,682,1024] };
function box(name, meta, i) {
  const w = Math.floor(meta.width/2), r = i>>1;
  const ys=atlasRow[name] || [0,362,724,1086];
  return {left:(i%2)*w+4, top:ys[r]+4, width:w-8, height:ys[r+1]-ys[r]-8};
}
const raw = (b,w,h) => sharp(b,{raw:{width:w,height:h,channels:3}});
async function resample(src, rect, w,h, flip=false) {
  const img=sharp(src).extract(rect).removeAlpha().resize(w,h,{fit:'fill',kernel:'lanczos3'});
  // Flip only the extracted region. Before extract, sharp.flop would exchange atlas cells.
  const rgb=await img.raw().toBuffer();
  return flip ? raw(rgb,w,h).flop().raw().toBuffer() : rgb;
}
// Median-cut followed by three palette refinements. Work in RGB with extra weight
// on green to keep nearby shades of grass distinct. Do not dither the flat water.
function indexColors(pixels, limit) {
  const points=[];
  for(let i=0;i<pixels.length;i+=3) points.push(i);
  function bucket(p) {
    const min=[255,255,255], max=[0,0,0], sums=[0,0,0];
    for(const i of p) for(let c=0;c<3;c++){
      const v=pixels[i+c];
      min[c]=Math.min(min[c],v); max[c]=Math.max(max[c],v); sums[c]+=v;
    }
    const ranges=max.map((v,c)=>(v-min[c])*[1,1.18,.92][c]);
    const spread=Math.max(...ranges);
    return { p, score:Math.sqrt(p.length)*spread*spread, axis:ranges.indexOf(spread),
      center:sums.map(t=>Math.round(t/p.length)) };
  }
  const blocks=[bucket(points.slice())];
  while(blocks.length<limit) {
    blocks.sort((a,b)=>b.score-a.score);
    const {p,axis}=blocks[0];
    if(!blocks[0].score) break;
    p.sort((a,b)=>pixels[a+axis]-pixels[b+axis]);
    const cut=p.length>>1;
    blocks.splice(0,1,bucket(p.slice(0,cut)),bucket(p.slice(cut)));
  }
  const palette=blocks.map(b=>b.center);
  for(let round=0;round<=3;round++) {
    const sum=palette.map(()=>[0,0,0,0]);
    for(const i of points) {
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      let best=0, dist=Infinity;
      for(let j=0;j<palette.length;j++){
        const p=palette[j],dr=p[0]-r,dg=p[1]-g,db=p[2]-b;
        const d=dr*dr+1.25*dg*dg+.8*db*db;
        if(d<dist){dist=d;best=j;}
      }
      const s=sum[best]; s[0]+=r; s[1]+=g; s[2]+=b; s[3]++;
      if(round===3) pixels.set(palette[best],i);
    }
    for(let j=0;j<sum.length;j++) if(sum[j][3])
      for(let k=0;k<3;k++) palette[j][k]=Math.round(sum[j][k]/sum[j][3]);
  }
}
async function pack(rgb, w,h, name, scale=4, colors=56) {
  // Reduce noise in flat materials. Keep undithered, compact clusters with a 1-pixel highlight on major edges.
  const pixels=Buffer.from(rgb);
  const y=i=>rgb[i]*.299+rgb[i+1]*.587+rgb[i+2]*.114;
  for(let j=1;j<h-1;j++) for(let x=1;x<w-1;x++){
    const off=3*(j*w+x), l=y(off), adj=[off-3,off+3,off-w*3,off+w*3];
    const nearby=adj.filter(k=>Math.abs(y(k)-l)<12);
    const edge=l-adj.reduce((s,k)=>s+y(k)*.25,0);
    for(let c=0;c<3;c++){
      const avg=(rgb[off+c]*2+nearby.reduce((s,k)=>s+rgb[k+c],0))/(2+nearby.length);
      const col=avg+.36*edge+.08*(avg-l);
      pixels[off+c]=Math.round(Math.min(255,Math.max(0,col)));
    }
  }
  indexColors(pixels,colors);
  // One exact block per grid pixel. Preserve the original four-times texture contract.
  await raw(pixels,w,h).resize(w*scale,h*scale,{kernel:'nearest'}).png({compressionLevel:9,adaptiveFiltering:false}).toFile(target(name));
}
async function main() {
  for(const [atlas,names] of Object.entries(scenes)){
    const file=path.join(input,atlas+'.png'),meta=await sharp(file).metadata();
    for(const [i,name] of names.entries()){
      const rgb=await resample(file,box(atlas,meta,i),240,126);
      await pack(rgb,240,126,'ventures/bg/'+name+'.png');
    }
  }
  for(const [atlas,cells] of Object.entries(waters)){
    const file=path.join(input,atlas+'.png'),meta=await sharp(file).metadata();
    for (const [i,[line,...zones]] of cells.entries()) {
      for(const [variant,z] of zones.entries()){
        const bounds=box(atlas,meta,i);
        const rule=lakes.split('\n').find(t=>t.trimStart().startsWith(z+':'));
        const hz=Math.round(126*Number(rule.match(/hz: ([0-9.]+)/)[1]));
        const shore=Math.round(bounds.height*line);
        // Secondary views move along the same waterfront, with different framing.
        const crop = variant?[0,.14,.24,.12,.23,.29][variant]:0;
        const narrow = Math.floor(crop*bounds.width);
        bounds.left+=variant%2 ? 0 : narrow;
        bounds.width-=narrow;
        const land=await resample(file,{...bounds,height:shore},240,hz,variant%2);
        const water=await resample(file,{...bounds,top:bounds.top+shore,height:bounds.height-shore},240,126-hz,variant%2);
        // Let the game's fish shadows, ripples and sparkle effects read over flatter open water.
        for(let row=0;row<126-hz;row++) for(let x=0;x<240;x++){
          const at=(row*240+x)*3, depth=row/(126-hz);
          for(let c=0;c<3;c++) {
            const hue=[12,43,75][c], blend=.08+.43*depth;
            water[at+c]=Math.round(water[at+c]*(1-blend)+hue*blend);
          }
        }
        await pack(Buffer.concat([land,water]),240,126,'lakes/z'+z+'.png');
      }
    }
  }
  for (const [file,w,h,scale,dest] of [['atelier',160,120,4,'craft/workshop.png'],['night',416,208,3,'art/vista_moon.png']]){
    const src=path.join(input,file+'.png'), meta=await sharp(src).metadata();
    await pack(await resample(src,{left:0,top:0,width:meta.width,height:meta.height},w,h),w,h,dest,scale,64);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});

