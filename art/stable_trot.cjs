// Biscuit on the trail, walking left. Offset opposing limbs by four frames.
// Frames 0 and 4 are double support. A planted foot moves right at a constant rate.
'use strict';
module.exports = function trot({ canvas }, step) {
  const art=canvas(80,80);
  const { oval, poly, line, box, pixel }=art;
  const K='231526', k='493043', b='713739', B='a45835', a='cc7944', f='eea65d', h='ffca81';
  const C='fff3d5', c='edc297', w='ffffff', p='ee8275', P='ffad91';
  const r='7d203d', R='c22441', s='f64a48', t='ff7680', l='ffb0a0';
  const v='41256d', m='6b379a', M='a564cf', G='ffcb54', Y='fff2a2';
  const D='34406a', S='a5afcf', V='ebe9fb';

  const near=step%8, far=(near+4)%8;
  const rise=[0,1,0,-2][near%4], head=[-1,1,1,-1][near%4];
  const swing=[9,7,1,-7,-10,-8,-1,7];
  const hip=40, waist=61+rise;

  function leg(i,front) {
    const toe=[27,32,37,42,47,47,38,29][i];
    const y=[75,75,75,75,75,72,69,71][i];
    const x=toe+3, joint=hip+(front?2:-3);
    poly(K,joint-5,waist,joint+5,waist,x+4,y,x-5,y);
    poly(B,joint-4,waist,joint+4,waist,x+3,y,x-4,y);
    poly(front?f:a,joint-4,waist,joint+1,waist,x+1,y,x-4,y);
    if(i===5 || i===6) {
      // Heel rises first and the toes follow the back foot through.
      poly(K,toe-7,y+2,toe-3,y-3,toe+4,y-6,toe+7,y-3,toe+4,y+2,toe-4,y+4);
      poly(front?f:a,toe-6,y+2,toe-2,y-3,toe+4,y-5,toe+6,y-3,toe+3,y+1,toe-4,y+3);
      oval(front?C:c,toe-3,y+1,3,1.8);
      line(B,toe-3,y,toe-4,y+2);
    } else {
      oval(K,toe,y,7.4,4.6); oval(B,toe,y,6.2,3.7);
      oval(front?f:a,toe,y-1,5.8,2.7);
      oval(front?C:c,toe-2,y+1,4.6,2.2);
      line(front?c:B,toe-4,y+1,toe-4,y+2);
      line(front?c:B,toe-1,y+1,toe-1,y+2);
      line(front?h:f,toe-4,y-2,toe-1,y-3);
    }
  }
  function arm(i,front) {
    const x=front?42:31, y=52+rise, dx=swing[i];
    const u=x+dx, q=y+11-Math.round(dx*dx/22);
    poly(K,x-5,y-4,x+4,y-3,u+5,q-2,u-4,q+2);
    poly(front?S:D,x-4,y-3,x+3,y-2,u+4,q-2,u-3,q+1);
    oval(front?V:S,x,y+1,4.8,4.6);
    line(front?w:S,x-3,y,x-1,y-2,x+2,y-2);
    line(D,u-4,q-3,u,q-5,u+3,q-4);
    oval(K,u,q,5.8,5.6); oval(B,u,q,4.8,4.7);
    oval(front?f:a,u-1,q-1,4.1,3.9);
    oval(front?h:f,u-2,q-2,2.2,1.6);
    line(B,u-3,q+1,u-3,q+2); line(B,u,q+2,u,q+3);
  }

  // A soft wag in counterpoint to the gait, below the loose red scarf.
  const tx=[68,69,70,70,69,67,66,66][near], ty=[56,58,60,58,55,52,51,53][near];
  poly(K,48,waist-1,57,waist,tx-3,ty,tx,ty-2,tx+3,ty,tx+3,ty+5,tx-3,ty+9,57,waist+7,49,waist+6);
  poly(B,49,waist,57,waist+1,tx-3,ty+1,tx,ty-1,tx+2,ty,tx+2,ty+4,tx-4,ty+8,57,waist+6,49,waist+5);
  poly(f,50,waist+1,57,waist+1,tx-3,ty+1,tx,ty-1,tx+1,ty+3,tx-4,ty+6,57,waist+5,50,waist+4);
  line(h,58,waist+2,tx-2,ty+1,tx,ty+1);

  leg(far,false);
  leg(near,true);
  arm(far,false);
  // Purple apron, brass buckle, tool pouch and ivory shirt.
  const y=waist;
  oval(K,39,y-3,16.5,12.5); oval(v,39,y-3,15.4,11.5);
  poly(K,28,y-11,39,y-9,43,y+7,31,y+9,24,y+6,24,y-4);
  poly(m,29,y-11,39,y-9,42,y+6,32,y+8,25,y+5,25,y-4);
  line(M,26,y-4,26,y+4,30,y+6);
  line(G,25,y+5,30,y+7,40,y+6,48,y+4);
  line(G,30,y-6,32,y-8,34,y-6,32,y-4,30,y-6); pixel(32,y-6,Y);
  box(K,24,y-1,53,y+2); box(B,25,y,52,y+1);
  box(K,26,y-2,32,y+3); box(G,27,y-1,31,y+2); box(b,28,y,30,y+1);
  line(Y,27,y,27,y-1,29,y-1);
  poly(K,44,y-2,54,y-3,56,y+4,54,y+6,46,y+6,44,y+3);
  box(B,45,y-1,54,y+4); box(a,45,y-1,53,y+1);
  line(b,45,y,50,y+3,54,y); box(G,49,y+1,50,y+2);
  pixel(49,y+1,Y);
  arm(near,true);

  // The loose end of Biscuit's neckerchief.
  const wave=[0,2,3,1,-1,-3,-2,-1][near], tip=43+wave;
  const bend=42+[1,0,-1,-2,-1,0,1,2][near];
  poly(K,39,y-13,52,43+rise,62,bend-2,72,tip-2,69,tip+2,74,tip+6,63,tip+6,55,48+rise,45,y-7);
  poly(r,40,y-13,53,44+rise,62,bend-1,70,tip-1,68,tip+2,72,tip+5,64,tip+5,55,47+rise,45,y-8);
  poly(R,42,y-13,53,44+rise,62,bend-1,70,tip-1,66,tip+2,69,tip+4,63,tip+3,55,46+rise,45,y-9);
  line(s,50,46+rise,61,bend,68,tip);
  poly(K,24,y-16,43,y-21,50,y-14,47,y-9,35,y-6,27,y-4,24,y-10);
  poly(r,25,y-16,43,y-20,49,y-14,46,y-10,35,y-7,28,y-5,25,y-10);
  poly(R,25,y-16,43,y-19,47,y-13,35,y-9,28,y-7,25,y-11);
  line(s,26,y-12,29,y-9,39,y-12,44,y-13);
  oval(r,47,y-13,4,3.4); oval(s,47,y-14,2.5,1.9);

  // Silhouette in profile, with the second ear peeking past the forelock.
  const q=31+head, flop=[-1,-2,1,2][near%4];
  poly(K,16,q-4,11,q-10,15,q-16,21,q-16,27,q-10);
  poly(B,16,q-6,12,q-10,16,q-15,20,q-15,25,q-10);
  poly(f,14,q-10,16,q-15,20,q-15,22,q-13);
  poly(p,14,q-10,17,q-13,20,q-11,17,q-7);
  oval(K,33,q,24.4,18.6); oval(B,33,q,23.3,17.5);
  oval(a,32,q-1,22.2,16.5); oval(f,31,q-2,21.4,15.6);
  oval(h,26,q-9,12,7);
  poly(K,20,q-12,25,q-16,24,q-19,30,q-17,36,q-20,35,q-17,42,q-18,39,q-11);
  poly(a,21,q-11,27,q-16,26,q-17,30,q-16,35,q-19,34,q-15,40,q-17,38,q-10);
  poly(f,22,q-10,28,q-16,32,q-15,37,q-15,38,q-10);
  line(h,25,q-11,29,q-15,33,q-16);
  // Ivory blaze swept back into the tuft.
  poly(c,12,q+3,17,q-7,25,q-14,29,q-15,21,q-7,20,q-1,24,q+7);
  poly(C,11,q+3,15,q-6,24,q-14,25,q-14,19,q-6,18,q,21,q+6);
  line(w,14,q-2,17,q-7,20,q-10);
  line(C,29,q-9,34,q-10,37,q-9);
  // Rose ear folds back on the upstroke.
  const e=q-3+flop;
  poly(K,40,q-10,46,q-15,55,q-13,62,e-3,60,e+3,53,e+6,48,e+5,45,q-1);
  poly(B,41,q-10,46,q-14,54,q-12,61,e-3,59,e+2,53,e+5,49,e+4,46,q-2);
  poly(f,41,q-10,47,q-13,53,q-11,60,e-3,57,e,52,e+1,48,q-4);
  poly(h,42,q-10,47,q-13,53,q-11,57,e-6,50,q-9,46,q-6);
  poly(p,47,q-6,53,e-3,58,e,53,e+3,49,e+2);
  line(P,50,e-1,53,e-2,56,e);
  line(b,48,e+1,54,e-2,59,e);
  line(a,45,q-4,47,e+3,51,e+5);
  // Happy open smile, visible tongue and button nose.
  oval(K,20,q+10,13.8,9.5); oval(c,20,q+10,12.7,8.6); oval(C,20,q+8,12.4,8.1);
  poly(C,16,q+4,24,q+3,30,q+6,35,q+6,31,q+11,24,q+14,16,q+11);
  poly(K,11,q+10,16,q+11,23,q+11,29,q+8,26,q+14,21,q+17,15,q+16);
  poly(r,14,q+12,21,q+12,27,q+10,24,q+14,20,q+16,16,q+15);
  const tongue=q+17+(near%4===1?1:0);
  oval(r,16,tongue-1,4.6,4.3); oval(t,16,tongue-1,3.6,3.4);
  line(l,13,tongue,14,tongue+1,17,tongue+1); line(R,16,tongue-3,16,tongue-1);
  line(K,27,q+9,30,q+7,31,q+8);
  oval(K,11,q+6,5.7,4.2); oval(k,11,q+5,4.2,2);
  box(S,8,q+4,10,q+4); pixel(8,q+5,w);
  oval(p,36,q+7,3.8,2.1); line(P,34,q+6,37,q+6);
  // Glossy brown eye, looking down the trail.
  line(B,23,q-5,27,q-7,30,q-7);
  line(B,10,q-8,12,q-12,16,q-15,18,q-15);
  oval(K,26,q+1,5.1,5.8); oval(b,26,q+3,4,3.2);
  oval(K,25,q,4.1,4.3); box(w,23,q-2,25,q); pixel(22,q,w);
  line(h,27,q+4,29,q+3); pixel(28,q+3,C);
  // Preserve a continuous dark contour through the overlapping poses.
  const ink=parseInt(K+'ff',16);
  for(let y=1;y<79;y++) for(let x=1;x<79;x++) {
    const at=(y*80+x)*4, color=art.data.readUInt32BE(at);
    if(!color || color===ink) continue;
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      if(!art.data[at+4*(dy*80+dx)+3]) pixel(x+dx,y+dy,K);
    }
  }
  return art;
};
