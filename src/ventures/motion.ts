// A beat is a visual cue only. All drops, chains, levels and rewards come from the hub.
import type { Phase } from './timeline';

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function smooth(v: number) {
  const s = clamp(v);
  return s * s * (3 - 2 * s);
}
export type Action = 'slash' | 'pierce' | 'double' | 'jump' | 'arrow' | 'shot' | 'magic' | 'heal' | 'song';
export type Fighter = { job: string; weapon?: number };
export const ENEMY = { x: 184, y: 108 };

// Sort a list of indices, keeping the hub's original indexes intact for level-ups.
function rank(job: string) {
  if (['PLD', 'NIN', 'WAR', 'RUN'].includes(job)) return 0;
  if (['RNG', 'COR'].includes(job)) return 2;
  if (['BLM', 'SMN', 'BRD', 'RDM', 'WHM', 'GEO', 'SCH'].includes(job)) return 3;
  return 1;
}
export function formation<T extends Fighter>(team: T[]) {
  return team.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m.job) - rank(b.m.job) || a.i - b.i);
}

// Weapon codes match item_weapon.skill (skill_type.yaml). Guests may have no equipment data.
export function actionFor({ job, weapon }: Fighter, turn: number, solo: boolean): Action {
  if (job === 'RUN') return 'slash';
  if (job === 'DNC') return 'double';
  if (job === 'SCH' || job === 'GEO') return 'magic';
  if (job === 'WHM' && !solo && turn % 3 !== 2) return 'heal';
  if (job === 'BRD' && !solo && turn % 2 === 0) return 'song';
  if (['BLM', 'WHM', 'SMN', 'BRD'].includes(job) || (['RDM', 'BLU'].includes(job) && turn % 2 === 0)) return 'magic';
  if (job === 'DRG' && turn % 3 === 0) return 'jump';
  if (weapon === 26 || (!weapon && job === 'COR')) return 'shot';
  if (weapon === 25 || weapon === 27 || (!weapon && job === 'RNG')) return 'arrow';
  if (weapon === 1 || job === 'NIN' || (!weapon && ['MNK', 'PUP'].includes(job))) return 'double';
  if (weapon === 2 || weapon === 8 || (!weapon && ['THF', 'DRG'].includes(job))) return 'pierce';
  return 'slash';
}

export function position(slot: number, count: number, phase: Phase, roadT: number) {
  const center = slot - (count - 1) / 2;
  if (phase === 'road') return { x: 87 + 59 * roadT - center * 26, y: slot % 2 ? 113 : 98 };
  if (phase === 'home') return { x: 116 - center * 33, y: 106 + (slot % 2 ? 9 : -7) };
  if (phase === 'rest') {
    const side = slot % 2 ? 1 : -1;
    return { x: 120 + side * (28 + Math.floor(slot / 2) * 28), y: slot < 2 ? 103 : slot < 4 ? 114 : 94 };
  }
  // Six alternating near/far positions keep weapons clear of neighbouring faces.
  return { x: [128, 105, 84, 62, 43, 21][slot], y: [104, 118, 94, 113, 92, 115][slot] };
}

// One counter after each group of up to three. The defender gets a full recovery before acting.
export function beats(count: number, seconds: number) {
  if (!count) return { at: (_: number) => ({ dt: Infinity, turn: 0 }), counter: Infinity };
  const step = count === 1 ? 1.65 : count < 4 ? 1.25 : 1.04;
  const cycle = (count + Math.ceil(count / 3)) * step;
  const at = (slot: number) => {
    const offset = seconds - (slot + Math.floor(slot / 3)) * step;
    const turn = Math.floor((offset + cycle * 0.5) / cycle);
    return { dt: offset - turn * cycle, turn };
  };
  const a = at(Math.min(3, count) - 1);
  const b = at(count - 1);
  const nearest = (dt: number) => dt < -cycle / 2 ? dt + cycle : dt;
  const left = nearest(a.dt - step), right = nearest(b.dt - step);
  return { at, counter: Math.abs(left) < Math.abs(right) ? left : right };
}

export const isCast = (a: Action) => a === 'magic' || a === 'heal' || a === 'song';
export const isShot = (a: Action) => a === 'arrow' || a === 'shot';
export const isSupport = (a: Action) => a === 'heal' || a === 'song';
export function stride(action: Action, dt: number, start: { x: number; y: number }, job?: string) {
  if (isCast(action) || isShot(action)) return start;
  const reach = smooth((dt + 0.56) / 0.5) * (1 - smooth((dt - 0.14) / 0.52));
  const lift = Math.sin(Math.PI * clamp((dt + 0.59) / 0.62)) * (action === 'jump' ? 36 : job === 'DNC' ? 7 : 2);
  const x = start.x + (ENEMY.x - (action === 'pierce' ? 34 : 29) - start.x) * reach;
  return { x, y: start.y + (ENEMY.y - start.y) * reach - lift };
}

export const chainColors: Record<string, [string, string]> = {
  Fragmentation: ['#bc9cff', '#7affdb'], Distortion: ['#a8faff', '#5477ff'],
  Fusion: ['#ff692e', '#fff8b0'], Gravitation: ['#ac6be6', '#edbb63'],
  Scission: ['#ee9137', '#ffe393'], Liquefaction: ['#ff4b29', '#ffd77a'],
  Detonation: ['#3bea9d', '#cdffb7'], Impaction: ['#b781ff', '#fff1ff'],
  Reverberation: ['#486cff', '#83ebff'], Induration: ['#65dcff', '#ddffff'],
  Compression: ['#7437bc', '#e09dff'], Transfixion: ['#ffc864', '#fffff2'],
  Light: ['#ffcf58', '#ffffed'], Darkness: ['#6e45dc', '#f39bff'],
};
