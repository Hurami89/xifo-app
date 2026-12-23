// Biscuit's two jobs share a 20 fps clock. All positions are on the 64 x 80 character grid.
// The first seven entries retain the previous sheet's poses. Frames are addressed from zero.
'use strict';
const fps=20, tau=2*Math.PI;
const craft=[
  ['hold0'], ['hold1'], ['work0'], ['work1'], ['wow'], ['cheer'], ['oops'],
  ['hold1',{blink:true, wag:0}], ['hold0',{ear:-3, look:1, head:-1, wag:2}],
  ['hold0',{ear:1,wag:0, look:-1}],
  ['work0',{hands:2,head:2,wag:-1}], ['work1',{hands:-3,wide:1,head:-1,wag:2}],
  ['work0',{hands:-1,tilt:2,head:0,ear:-2,wag:0}], ['work1',{hands:-1,tilt:-2,head:1,wag:1}],
  ['hold0',{wide:2,hands:-3,ear:-2,head:1,wag:0}],
  ['wow',{wide:3,hands:-6,ear:-3,head:-1,wag:1}],
  ['work0',{hands:2,head:3,body:1,ear:2,wag:-1}],
  ['cheer',{raise:-3,head:-4,ear:2,body:-2,wag:-1}],
  ['cheer',{raise:5,head:0,ear:-1,body:0,wag:1}],
  ['hold0',{smile:true,hands:-6,wide:4,head:-1,ear:-3,wag:2}],
  ['wow',{hands:-2,wide:4,head:2,ear:3,wag:-1}],
  ['oops',{head:4,ear:2,hands:2,body:1}],
  ['oops',{head:1,ear:-1,hands:0}],
  ['hold0',{head:1,blink:true,ear:2,wide:1,hands:1,wag:-1}],
];
const weather=[
  ['idle0'], ['idle1'], ['talk0'], ['talk1'], ['point0'], ['point1'], ['cheer'],
  ['idle1',{blink:true,ear:1,wag:0}], ['idle0',{head:-1,ear:-3,look:-1,wag:2}],
  ['idle0',{wag:0,ear:1,look:1}],
  ['talk0',{mouth:'o',head:1,wag:2,mic:-2}],
  ['talk0',{head:-1,ear:-2,look:1,mic:-2,wag:-1}],
  ['talk1',{blink:true,head:2,wag:0,mic:-1}],
  ['talk1',{look:-1,head:0,wag:2}],
  ['point1',{tx:9,ty:40,head:2,look:-1,ear:1,wag:-1}],
  ['point0',{tx:6,ty:35,look:-1,wag:0}],
  ['point0',{tx:3,ty:27,head:-2,look:-1,ear:-3,wag:2}],
  ['point0',{tx:4,ty:31,head:0,mouth:'o',look:-1,wag:1}],
  ['point1',{tx:5,ty:34,head:2,blink:true,wag:0}],
  ['point1',{tx:3,ty:31,head:-1,look:-1,ear:-2,wag:-1}],
  ['point1',{tx:6,ty:36,head:1,look:-1,wag:2}],
  ['cheer',{raise:-3,head:-4,ear:2,wag:-1}],
  ['cheer',{raise:5,head:-1,ear:-3,body:0,wag:1}],
  ['idle0',{smile:true,mic:-1,head:-1,ear:-1,wag:2}],
];
const fixed=n=>Number(n.toFixed(5));
const samples=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/fps).map(fixed));
const track=(i,keys)=>keys.reduce((pose,[at,f])=>i>=at?f:pose,0);
const idle=[[0,0],[6,9],[9,1],[14,9],[17,0],[21,7],[23,0],[29,9],[32,1],[37,9],[40,0],
 [45,8],[51,0],[54,8],[59,0],[62,9],[65,1],[70,9],[73,0],[79,7],[81,0],[85,9],[88,1],[91,9],[94,0]];
const workCycle=[2,13,10,12,3,12,11,13];
const clamp=k=>Math.min(1,Math.max(0,k));
function hop(t,start,duration,height) {
  return Math.round(Math.sin(Math.PI*clamp((t-start)/duration))*height);
}
// frame, vertical lift, crystal Y, glint, next colour offset, blend, scale, white heat,
// inward attraction, integrated turns, halo. No wall-clock phase multiplication.
function craftRow(i,t) {
  const k=i/600, turns=t*(.45+k*.5), wave=Math.sin(tau*turns);
  const hot=clamp((k-.85)/.15), gather=clamp((k-.9)/.1);
  let f=workCycle[Math.floor(turns*8)%8];
  if(i<7) f=i<3?8:14;
  if(i>=540) f=i>=592?15:wave>0?4:15;
  return [f,0,Math.round(wave*(1+k)-5*gather),Math.floor(turns*2)%2,1+Math.floor(turns)%7,
    (.5-.5*Math.cos(tau*turns))*(.25+.35*k),1+.06*wave+.12*hot,hot,gather,turns,.18+.23*k];
}
const rest=(f,lift=0,bob=0,glint=0)=>[f,lift,bob,glint,1,0,1,0,0,0,.1];
const workshop={
  fps,
  idle:samples(96,(i,t)=>rest(track(i,idle),0,Math.round(Math.sin(tau*i/48)),Math.floor(i/24)%2)),
  work:samples(601,craftRow),
  nq:samples(52,(i,t)=>rest(track(i,[[0,4],[2,16],[4,18],[6,5],[10,18],[13,19],[21,5],[25,18],[28,19],[38,8],[45,1],[49,0]]),hop(t,.16,.44,4))),
  hq:samples(52,(i,t)=>rest(track(i,[[0,15],[2,16],[4,18],[5,5],[7,17],[11,5],[13,18],[14,16],[16,5],[18,17],[21,5],[24,18],[27,19],[32,5],[36,18],[39,19],[46,8],[50,0]]),hop(t,.16,.54,9)+hop(t,.76,.46,6))),
  fail:samples(52,(i,t)=>rest(track(i,[[0,20],[4,22],[7,6],[11,21],[20,6],[24,21],[30,6],[37,22],[43,23],[47,1],[50,0]]),hop(t,0,.25,2))),
};
const talk=[2,2,10,3,3,11,2,13,10,10,3,3,2,11,11,3,3,10,2,2,13,13,3,3];
const point=[4,4,17,5,5,15,4,19,17,17,20,5,4,4,15,5,19,17,4,4,5,5,20,20];
const presenter=(fn)=>samples(96,(i,t)=>{
  const [frame,lift=0]=fn(i,t);
  const {tx=4,ty=32}=weather[frame][1]||{};
  return [frame,lift,tx,ty];
});
const broadcast={
  fps,typeMs:55,readMs:45,minimumMs:6000,restMs:2500,flightMs:800,impactMs:600,
  idle:presenter(i=>[track(i,idle)]),
  talk:presenter((i,t)=>[i%48===21||i%48===22?12:talk[i%24],hop(t,.08,.36,2)]),
  point:presenter((i,t)=>[i<2?14:i<4?15:i<7?16:i%48===34||i%48===35?18:point[i%24],hop(t,.09,.43,3)]),
  hold:presenter(i=>[track(i,[[0,5],[10,19],[17,5],[24,20],[33,18],[35,5],[48,19],[54,5],[61,20],[70,5],[77,18],[79,5],[86,19],[92,5]])]),
  cheer:presenter((i,t)=>[track(i,[[0,22],[3,6],[5,21],[9,6],[12,22],[15,23],[22,6],[26,22],[29,23],[35,8],[44,0],[54,7],[56,0],[65,1],[73,9],[79,23],[88,0]]),hop(t,.06,.56,6)]),
};
module.exports={craft,weather,workshop,broadcast};
