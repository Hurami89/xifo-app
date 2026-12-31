import type { CampMob } from './api';
import { MOBS, MOBT, MOBT_W, MOB_W } from './art';
import metrics from './foeMetrics.json';

type Fit = { x: number; y: number; w: number; h: number };
const fits: Record<string, Fit> = metrics;
const airborne = new Set(['bee', 'bird', 'fly', 'pugil', 'bat', 'bomb', 'puk', 'ghost', 'weapon', 'eye', 'manta']);
const has = (table: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(table, key);

// Shared by the map, the preview, live playback and report panels. Inset art has a
// logical foot anchor independent of the transparent padding in the strip.
export function opponent(mob: CampMob, scene: string) {
  let key = scene === 'ssg' && mob.name === 'Robber Crab' ? 'Robber_Crab_SSG' : mob.name.replace(/[^A-Za-z0-9]/g, '_');
  // Keep the existing Garlaige override. The Wingrats sheet depicts a rabbit.
  if (scene === 'garlaige' && mob.name === 'Wingrats') key = 'Citadel_Bats';
  const named = has(MOBT, key);
  const name = named ? key : has(MOBS, mob.look) ? mob.look : 'slime';
  const side = named ? MOBT_W : MOB_W;
  const fit = fits[name] || { x: side / 2, y: side, w: side, h: side };
  return { src: named ? MOBT[name] : MOBS[name], fw: side, fh: side, scale: named ? 1.1 : 1.35, fit, air: airborne.has(mob.look) };
}

export const jobNames: Record<string, string> = {
  WAR: 'Warrior', MNK: 'Monk', WHM: 'White Mage', BLM: 'Black Mage', RDM: 'Red Mage', THF: 'Thief',
  PLD: 'Paladin', DRK: 'Dark Knight', BST: 'Beastmaster', BRD: 'Bard', RNG: 'Ranger', SAM: 'Samurai',
  NIN: 'Ninja', DRG: 'Dragoon', SMN: 'Summoner', BLU: 'Blue Mage', COR: 'Corsair', PUP: 'Puppetmaster',
  DNC: 'Dancer', SCH: 'Scholar', GEO: 'Geomancer', RUN: 'Rune Fencer',
};
export const jobColor: Record<string, string> = {
  WAR: '#ffa283', MNK: '#ffbd6a', WHM: '#afffd3', BLM: '#c49efe', RDM: '#ff878d', THF: '#9fdb7e',
  PLD: '#fbe9ad', DRK: '#c8a5e7', BST: '#d7c985', BRD: '#f9da64', RNG: '#c3dc80', SAM: '#ff9e78',
  NIN: '#bbb1ff', DRG: '#9ec9ff', SMN: '#b8edb9', BLU: '#78bcff', COR: '#ffc277', PUP: '#f5ad7e',
  DNC: '#ff88bc', SCH: '#ffda80', GEO: '#60f2c5', RUN: '#83ddff',
};
