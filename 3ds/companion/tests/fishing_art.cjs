/*
 * Pack XIFO's own generated pixel lakes and fish at their native 1x grid.
 * Uses Node built-ins on the host. The device needs no PNG decoder.
 */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const {inflateSync} = require('node:zlib');
const assert = require('node:assert/strict');
const [app, output] = process.argv.slice(2);
if (!app || !output) throw Error('Usage: node fishing_art.cjs XIFO_ROOT OUTPUT.hpp');
const db = JSON.parse(fs.readFileSync(path.join(app, 'src/fishData.json'), 'utf8'));
const colors = new Set();
function readGrid(file, scene) {
    const buf = fs.readFileSync(path.join(app, 'assets', file));
    assert.equal(buf.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
    let w, h, fmt, pal, alpha;
    const parts = [];
    for (let i=8;i+12<=buf.length;) {
        const n=buf.readUInt32BE(i), k=buf.toString('ascii',i+4,i+8);
        assert(n<=buf.length-i-12);
        const part=buf.subarray(i+8,i+8+n);
        if (k==='IHDR') {
            w=part.readUInt32BE(0); h=part.readUInt32BE(4); fmt=part[9];
            assert.equal(part[8],8); assert.equal(part[12],0);
            assert([2,3,6].includes(fmt));
            assert(scene ? (w===960 && h===504) :
                ((w===96 && h===48) || (w===128 && h===64)));
        } else if (k==='PLTE') pal=part;
        else if (k==='tRNS') alpha=part;
        else if (k==='IDAT') parts.push(part);
        else if (k==='IEND') break;
        i+=n+12;
    }
    const bpp=fmt===3?1:fmt===2?3:4, stride=w*bpp, bytes=(stride+1)*h;
    const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:bytes});
    assert.equal(raw.length,bytes);
    const grid=new Uint32Array(w*h/16);
    for (let y=0;y<h;y++) {
        const base=y*(stride+1)+1, filter=raw[base-1];
        assert(filter<=4);
        for (let j=0;filter && j<stride;j++) {
            const i=base+j;
            const a=j>=bpp?raw[i-bpp]:0, b=y?raw[i-stride-1]:0;
            if (filter===1) raw[i]+=a;
            else if (filter===2) raw[i]+=b;
            else if (filter===3) raw[i]+=(a+b)>>1;
            else {
                const c=y && j>=bpp?raw[i-stride-1-bpp]:0;
                const da=Math.abs(b-c), db=Math.abs(a-c), dc=Math.abs(a+b-2*c);
                raw[i]+=da<=db && da<=dc?a:db<=dc?b:c;
            }
        }
        if (y%4) continue;
        for (let x=0;x<w;x+=4) {
            const i=base+x*bpp, idx=raw[i];
            const a=fmt===6?raw[i+3]:fmt===3?(alpha?.[idx]??255):255;
            if (!a) continue;
            const p=fmt===3?pal:raw, j=fmt===3?3*idx:i;
            assert(j+2<p.length);
            grid[(y>>2)*(w>>2)+(x>>2)]=(a<<24)|(p[j]<<16)|(p[j+1]<<8)|p[j+2];
        }
    }
    return { grid,w:w/4,h:h/4 };
}
const lines = ['// XIFO pixel data. Generated from assets/lakes and assets/px.',
    '#pragma once','#include <stdint.h>','namespace xifo::lakeart {',
    'struct Picture { int w,h; const char *dots; const uint32_t *palette; };'];
const escape = Array.from({length:256},(_,i)=>'\\'+i.toString(8).padStart(3,'0'));
function emit(name, picture) {
    const { grid,w,h }=picture;
    const pal=new Map();
    const pixels=Array.from(grid,c=>{
        if(!pal.has(c)) pal.set(c,pal.size);
        return pal.get(c);
    });
    assert(pal.size<=256,name+' palette '+pal.size);
    colors.add(pal.size);
    lines.push('inline constexpr uint32_t '+name+'p[] = {'+
        Array.from(pal.keys(),v=>'0x'+v.toString(16)+'u').join(',')+'};');
    lines.push('inline constexpr char '+name+'d[] =');
    for(let i=0;i<pixels.length;i+=w)
        lines.push('"'+pixels.slice(i,i+w).map(x=>escape[x]).join('')+'"');
    lines.push(';');
    return '{'+[w,h,name+'d',name+'p'].join(',')+'}';
}
const zones=db.zones.map(z=>{
    const bg=readGrid('lakes/z'+z.id+'.png',true);
    const fg=readGrid('lakes/z'+z.id+'_fg.png',true);
    for(let i=0;i<fg.grid.length;i++) {
        const c=fg.grid[i], a=c>>>24;
        if (!a) continue;
        if (a===255) { bg.grid[i]=c; continue; }
        let result=0xff000000;
        for (const shift of [0,8,16])
            result|=Math.round((a*((c>>>shift)&255)+(255-a)*((bg.grid[i]>>>shift)&255))/255)<<shift;
        bg.grid[i]=result;
    }
    return emit('z'+z.id,bg);
});
const species=Object.keys(db.fish).map(Number).sort((a,b)=>a-b).map(fid=>{
    const name='px/f'+fid+'.png';
    // Some large species in the data have no corresponding XIFO sprite.
    if(!fs.existsSync(path.join(app,'assets',name))) return '{0,0,nullptr,nullptr}';
    return emit('f'+fid,readGrid(name,false));
});
lines.push('inline constexpr Picture scenes[] = {',zones.join(',\n'),'};',
    'inline constexpr Picture sprites[] = {',species.join(',\n'),'};',
    '} // namespace xifo::lakeart','');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,lines.join('\n'),'ascii');
console.log('Packed',zones.length,'XIFO lakes and',species.filter(v=>!v.includes('nullptr')).length,
    'sprites. Largest palette',Math.max(...colors));
