// Display only. The automatic fisher owns all timing, odds, items and rewards.
const clamp=(t:number)=>Math.min(1,Math.max(t,0));
const smooth=(t:number)=>t*t*(3-2*t);
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
type Point={x:number;y:number};

// Keep the float attached to the rod for the backswing. Release forward with a ballistic arc.
export function castPosition(progress:number, tip:Point, water:Point) {
  const c=clamp(progress);
  if(c<.38)return {x:tip.x-3+5*Math.sin(c/.38*Math.PI), y:tip.y+11};
  const u=(c-.38)/.62;
  return {x:mix(tip.x-3,water.x,1-(1-u)**1.55),y:mix(tip.y+11,water.y,u)-u*(1-u)*90};
}

// Transform the attachment pixel by the same flip and rotation as the visible sprite.
// Frames are 64 by 32. A fraction of a pixel is enough to hide the line end beneath the art.
export function hookPosition(centre:Point, w:number,h:number, cycle:number, angle:number, flip:boolean, points?:readonly number[]) {
  const i=2*Math.floor((cycle-Math.floor(cycle))*8);
  const u=(points?((points[i]+.5)/64-.5):-.43)*w*(flip?-1:1);
  const v=points?((points[i+1]+.5)/32-.5)*h:0;
  const a=angle*Math.PI/180;
  return {x:centre.x+Math.cos(a)*u-Math.sin(a)*v,y:centre.y+Math.sin(a)*u+Math.cos(a)*v};
}

// The mouth is attached to the line at every angle. Heavy salvage hangs from the top instead.
export function prizePose(age:number, start:Point, item:boolean, large:boolean, fisher:boolean, still=false, facingRight=false, points?:readonly number[]) {
  const t=still?1:Math.max(0,age), u=clamp(t), settle=Math.max(0,t-1);
  const lift=smooth(u);
  const swing=still?0:Math.sin(8.5*settle)*Math.exp(-2.1*settle);
  const breath=still?0:Math.sin(4.8*settle);
  const w=mix(item?27:large?48:39,item?39:large?65:55,lift),h=w/2;
  const x=mix(start.x,fisher?85:116,lift)+swing*5+breath;
  const y=mix(start.y,fisher?53:57,lift)-Math.sin(Math.PI*u)*(item?19:26)+breath*1.6;
  const angle=item?8*Math.sin(u*Math.PI)+swing*7:
    (facingRight?-1:1)*(7+53*lift+Math.sin(u*Math.PI*3)*13+14*swing+breath*4);
  const a=angle*Math.PI/180;
  const cycle=still||item?0:(1-Math.exp(-t*2))*2.2+t*.78;
  const anchor=item?{x:x+Math.sin(a)*h*.39,y:y-Math.cos(a)*h*.39}
    :hookPosition({x,y},w,h,cycle,angle,facingRight,points);
  return {x,y,w,h,angle,anchor,cycle};
}

// Stable, zone-specific scenery. Drawing more frames never uses a gameplay random roll.
export function sceneryRandom(seed:number) {
  let v=seed|0;
  return (lo:number,hi:number)=>{
    v=(Math.imul(v,1664525)+1013904223)>>>0;
    return lo+(hi-lo)*v/4294967296;
  };
}
