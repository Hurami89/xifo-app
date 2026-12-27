// Node 22+. Encode the exact native buffers, doubled for display. No external artwork.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const out = process.argv[2];
fs.mkdirSync(out,{recursive:true});
function u32(value) {
  const b=Buffer.alloc(4);
  b.writeUInt32BE(value); return b;
}
function chunk(type,data) {
  const payload=Buffer.concat([Buffer.from(type),data]);
  return Buffer.concat([u32(data.length),payload,u32(zlib.crc32(payload))]);
}
for (const [i,name] of ['weather','character','squad','guide','fishing','ventures','stable'].entries()) {
  const src=fs.readFileSync('display-'+i+'.bgr');
  const width=800, height=988, stride=width*3+1;
  const dst=Buffer.alloc(height*stride);
  for (let y=0;y<height;++y) for (let x=0;x<width;++x) {
    const top=y<480;
    const row=(y>>1)-(top ? 0 : 254);
    const col=(x>>1)-(top ? 0 : 40);
    const offset=(top ? 0 : 400*240*3)+(col*240+239-row)*3;
    const visible=row>=0 && col>=0 && col<(top ? 400 : 320);
    for (let c=0;c<3;++c) dst[y*stride+x*3+1+c]=visible ? src[offset+2-c] : [4,9,16][c];
  }
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',Buffer.concat([u32(width),u32(height),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(dst)),chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync(path.join(out,'XIFO-'+name+'.png'),png);
}
