// Short, local effects in the stage's 240 x 126 coordinate system.
import React from 'react';
import { View } from 'react-native';
import { Action, chainColors, clamp, ENEMY, isCast, isShot, isSupport, smooth } from './motion';

type Point = { x: number; y: number; P: number };
const tau = Math.PI * 2;
const spot = (p: Point, x: number, y: number, w: number, h: number) => ({
  position: 'absolute' as const, left: (x - w / 2) * p.P, top: (y - h / 2) * p.P,
  width: w * p.P, height: h * p.P,
});

function dot(p: Point, id: string | number, x: number, y: number, w: number, h: number, color: string, opacity = 1, angle = 0) {
  return <View key={id} style={{ ...spot(p, x, y, w, h), backgroundColor: color, opacity: clamp(opacity),
    transform: angle ? [{ rotate: angle + 'rad' }] : undefined }} />;
}

export function Halo(p: Point & { w: number; h: number; color: string; opacity?: number; solid?: boolean }) {
  return <View style={{ ...spot(p, p.x, p.y, p.w, p.h), borderRadius: p.w * p.P,
    borderColor: p.color, borderWidth: p.solid ? 0 : Math.max(1, p.P * 0.85),
    backgroundColor: p.solid ? p.color : 'transparent', opacity: clamp(p.opacity ?? 1) }} />;
}

export function Shimmer(p: Point & { size: number; color: string; alpha: number }) {
  const { x, y, size: s, color, alpha } = p;
  return <>
    {dot(p, 0, x, y, s * 0.64, 1, color, alpha)}
    {dot(p, 1, x, y, 1, s, color, alpha)}
    {dot(p, 2, x, y, 1.8, 1.8, '#ffffff', alpha, Math.PI / 4)}
  </>;
}

// Arcane motes rise from the casting circle, then converge at hand height.
export function Charge(p: Point & { t: number; color: string }) {
  const { x, y, t, color } = p;
  const strength = Math.sin(t * Math.PI);
  return <>
    <Halo {...p} w={30} h={7} color={color} opacity={strength * 0.38} solid />
    <Halo {...p} w={25 + 7 * t} h={6 + 2 * t} color={color} opacity={strength} />
    {Array.from({ length: 7 }, (_, i) => {
      const theta = (i / 7 + t * 0.47) * tau;
      const f = (t + i / 7) % 1;
      return dot(p, i, x + 14 * Math.cos(theta) * (1 - f * 0.55), y - f * 34 + 2 * Math.sin(theta),
        1, 2.8, i % 2 ? color : '#fff', Math.sin(Math.PI * f) * strength);
    })}
  </>;
}

export function attackColor(action: Action, job: string, turn: number) {
  if (job === 'DNC') return '#ff88bc';
  if (job === 'SCH') return '#ffda80';
  if (job === 'GEO') return '#60f2c5';
  if (job === 'RUN') return Math.abs(turn) % 2 ? '#ff7062' : '#83ddff';
  if (action === 'heal') return '#95ffca';
  if (action === 'song') return '#ffe57a';
  if (action === 'magic') {
    if (job === 'WHM') return '#fff3b4';
    if (job === 'BLU') return '#83eaff';
    return ['#ff8e42', '#99ebff', '#dbaaff'][Math.abs(turn) % 3];
  }
  return action === 'shot' ? '#ffbe5c' : action === 'jump' ? '#8eefff' : '#ffdf8c';
}

export function Strike(p: Point & { job?: string; dt: number; action: Action; color: string; target: { x: number; y: number } }) {
  const { dt, action, color, target } = p;
  const shot = isShot(action), spell = isCast(action), support = isSupport(action);
  const tx = target.x, ty = target.y - 16;
  if ((shot || spell) && dt < 0) {
    const start = action === 'shot' ? 0.21 : shot ? 0.36 : 0.47;
    if (dt < -start) return null;
    const t = clamp(1 + dt / start);
    const ox = p.x + 10, oy = p.y - 19;
    const birdsEye = spell ? 14 : action === 'arrow' ? 4 : 0;
    const arc = (u: number) => oy + (ty - oy) * u - Math.sin(u * Math.PI) * birdsEye;
    const angle = Math.atan2(arc(t) - arc(t - 0.05), (tx - ox) * 0.05);
    const x = ox + (tx - ox) * t;
    return <>
      {[1, 2, 3, 4].map(i => {
        const f = Math.max(0, t - i * 0.057);
        return dot(p, i, ox + (tx - ox) * f, arc(f), 4 - i * 0.6, spell ? 2.2 : 1, color, 1 - i * 0.2, angle);
      })}
      {spell ? <>
        <Halo {...p} x={x} y={arc(t)} w={10} h={10} color={color} opacity={0.46} solid />
        <Shimmer {...p} x={x} y={arc(t)} size={10} color={color} alpha={1} />
      </> : dot(p, 'tip', x, arc(t), action === 'arrow' ? 11 : 6, 1.3, '#fff8db', 1, angle)}
    </>;
  }
  if (dt < 0) return null;
  if (support) {
    const f = clamp(dt / 0.8);
    return <>
      <Halo {...p} x={tx} y={target.y} w={24 + 12 * f} h={8} color={color} opacity={1 - f} />
      {[0, 1, 2, 3, 4].map(i => <Shimmer key={i} {...p} x={tx + (i - 2) * 6} y={target.y - 32 * f - (i % 2) * 6}
        alpha={Math.sin(Math.PI * f)} color={color} size={7} />)}
    </>;
  }
  // Signature flourishes use the existing attack clock and never change the fight.
  if (p.job === 'GEO' && dt < 0.72) {
    const u = dt / 0.72, drift = 1 - (1 - u) ** 2;
    const cy = target.y + 2, a = 1 - u;
    return <>
      <Halo {...p} x={tx} y={cy} w={22 + 34 * drift} h={7 + 9 * drift} color={color} opacity={a} />
      <Halo {...p} x={tx} y={cy} w={21 + 20 * drift} h={6 + 5 * drift} color="#edffce" opacity={a} />
      {Array.from({ length: 6 }, (_, i) => {
        const turn = i * tau / 6 + 1.6 * u, f = (i % 3 + 3) * 0.22;
        return dot(p, i, tx + Math.cos(turn) * 18, cy + Math.sin(turn) * 5 - 33 * drift * f, 2.5, 5,
          i % 2 ? '#e2ffa2' : color, Math.sin(u * Math.PI), Math.PI / 4);
      })}
      <Shimmer {...p} x={tx} y={ty} size={23 * a} color="#ebfff7" alpha={a} />
    </>;
  }
  if (p.job === 'SCH' && dt < 0.6) {
    const u = dt / 0.6, r = 11 + smooth(u) * 8;
    return <>
      {[0,1,2,3].map(i => {
        const theta = i * Math.PI / 2 + Math.PI / 4 + 0.44 * u;
        return dot(p,i,tx + Math.cos(theta) * r,ty + Math.sin(theta) * r,r * 2,1.1,color,1 - u,theta + Math.PI / 2);
      })}
      <Halo {...p} x={tx} y={ty} w={r * 1.72} h={r * 1.72} color="#fffbdd" opacity={1 - u} />
      <Shimmer {...p} x={tx} y={ty} size={38 * (1 - u)} color="#fff1ae" alpha={1 - u} />
    </>;
  }
  const second = action === 'double' && dt >= 0.2;
  const t = clamp((dt - (second ? 0.2 : 0)) / (spell ? 0.6 : 0.38));
  const dir = action === 'pierce' ? -0.13 : action === 'jump' ? 1.25 : second ? -0.84 : 0.84;
  if (t === 1) return null;
  return <>
    {p.job === 'DNC' && <>{[-1, 1].map(side => dot(p, side, tx + (9 + t * 12) * side, ty - 10 * t,
      2.3, 5.7, second ? '#ffe6a5' : color, 1 - t, side * (t * 2.4 + 0.4)))}</>}
    {p.job === 'RUN' && <>
      {dot(p, 'rune', tx, ty, 2, 24 + 13 * t, '#ff858c', 1 - t, -dir)}
      {[0,1,2,3].map(i => dot(p, 'seal' + i, tx + Math.cos(i * tau / 4) * 14, ty + Math.sin(i * tau / 4) * 14,
        3.4, 3.4, i % 2 ? '#fff2df' : '#7ed8ff', 1 - t, Math.PI / 4))}
    </>}
    {spell ? <Halo {...p} x={tx} y={ty} w={13 + 34 * t} h={13 + 34 * t} color={color} opacity={1 - t} /> : <>
      {dot(p, 'edge', tx, ty, 37 * (1 - t * 0.65), 4 - 3 * t, color, 0.75 * (1 - t), dir)}
      {dot(p, 'blade', tx, ty, 35 * (1 - t * 0.65), 1.55, '#fff', 1 - t, dir)}
    </>}
    <Shimmer {...p} x={tx} y={ty} size={19 * (1 - t)} color="#fffadc" alpha={1 - t} />
    {Array.from({ length: 7 }, (_, i) => {
      const a = i * tau / 7 + (second ? 1 : 0.2);
      const r = (9 + 13 * (1 - (1 - t) ** 2)) * (i % 2 ? 1 : 0.77);
      return dot(p, i, tx + Math.cos(a) * r, ty + Math.sin(a) * r + 6 * t * t,
        5 - t * 4, 1.2, i % 2 ? '#fff' : color, 1 - t, a);
    })}
  </>;
}

export function Chain(p: Point & { name: string; age: number }) {
  const [a, b] = chainColors[p.name] || chainColors.Light;
  const t = clamp(p.age / 1.5);
  const opacity = 1 - smooth((t - 0.4) / 0.6);
  const dark = ['Compression', 'Darkness', 'Gravitation'].includes(p.name);
  const radius = dark ? 35 - 27 * t : 9 + 28 * (1 - (1 - t) ** 3);
  const { x, y } = p;
  return <>
    <Halo {...p} w={radius * 1.72} h={radius * 1.72} color={a} solid opacity={0.3 * opacity} />
    <Halo {...p} w={radius * 2} h={radius * 2} color={b} opacity={opacity * 0.8} />
    <Halo {...p} w={radius * 1.65} h={radius * 1.65} color={a} opacity={opacity} />
    {Array.from({ length: 12 }, (_, i) => {
      const theta = (i / 12 + t * (dark ? -0.3 : 0.21)) * tau;
      const r = radius * (i % 2 ? 0.78 : 1);
      return dot(p, i, x + Math.cos(theta) * r, y + Math.sin(theta) * r, i % 2 ? 3 : 9, 2, i % 2 ? a : b, opacity, theta);
    })}
    {[-1, 1].map(i => dot(p, 'ray' + i, x, y, 54 * (1 - t), 2.4, b, opacity, i * 0.75))}
    <Shimmer {...p} size={34} color="#fff" alpha={opacity} />
  </>;
}

export function Fire({ P, time }: { P: number; time: number }) {
  const p = { P, x: 120, y: 113 };
  return <>
    <Halo {...p} w={63 + Math.cos(time * 7) * 4} h={17} color="#ff964b" solid opacity={0.27} />
    <Halo {...p} w={28} h={7} color="#ffb647" solid opacity={0.4} />
    {[-1, 1].map(i => dot(p, i, 120, 112, 17, 2.4, '#6b3e26', 1, i * 0.2))}
    {['#ed5330', '#ff9335', '#ffc842', '#ff9226', '#fff5b0'].map((col, i) => {
      const h = (i === 4 ? 5 : 13 - Math.abs(2 - i) * 2) + Math.round(2 * Math.sin(time * 9 + i * 7));
      return dot(p, 'f' + i, i === 4 ? 120 : 116 + i * 2, 111 - h / 2, 3.3, h, col, 1, 0.15 * Math.cos(time * 5 + i));
    })}
    {[0, 1, 2, 3, 4].map(i => {
      const t = (time * 0.52 + i / 5) % 1;
      return dot(p, 'e' + i, 120 + Math.sin(t * 7 + i) * 5 + 4 * t, 105 - 22 * t, 1, 1.6, '#ffea8c', 1 - t);
    })}
  </>;
}

const DUNES = new Set(['valkurm', 'buburimu', 'bibiki']);
export function Air({ scene, time, P, night, inside }: { scene: string; time: number; P: number; night: boolean; inside: boolean }) {
  const snow = scene === 'uleguerand';
  const ocean = DUNES.has(scene);
  const p = { P, x: ENEMY.x, y: ENEMY.y };
  const lights = night || inside;
  return <>
    {Array.from({ length: snow ? 14 : 7 }, (_, i) => {
      const t = (time * (ocean ? 0.4 : 0.095) + 0.17 * i) % 1;
      const dx = (i * 79 + 13 + t * (ocean ? 4 : 34)) % 240;
      const dy = ocean ? (52 + (i * 7) % 13) : snow ? t * 118 : (i * 47 + 60 - 28 * t) % 100;
      return dot(p, i, dx, dy, ocean ? 5 : 1.35, 1, lights && !snow ? '#ffe295' : '#fffbe4', Math.sin(t * Math.PI) * 0.72);
    })}
  </>;
}
