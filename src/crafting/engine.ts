// Craftzilla: the rules. Data is the server's own (src/crafting/data.json, made by the kit's
// dev/craftzilla/build_craft_data.py from sql/synth_recipes.sql, item_basic.sql and the auction house simulator's prices).
// The rolls are a port of the server's src/map/utils/synthutils.cpp (calculateSynthResult, handleMaterialLoss,
// doSynthSkillUp), with no gear, food or guild support: the character's plain skill, as the game sees it without them.
// The same rules run in the game's /craftzilla (modules/custom/lua/craftzilla.lua); keep the two alike.
import DATA from './data.json';

export const CRAFTS: string[] = DATA.crafts;
export const TAGS: string[] = DATA.tags;
export const CRAFT_SECONDS = 30;          // one craft (the user: "each craft should take 30 seconds")
export const CATCHUP_HOURS = 4;           // after the app was closed, at most this long is crafted at once (as fishing)

export type Item = { id: number; name: string; stack: number; rare: boolean; ex: boolean; shop: number; ah: number; sell: number };
export type Recipe = {
  id: number; ki: number; skills: [number, number][]; crystal: number; ingredients: number[]; results: number[]; qty: number[];
  tag: number; craft: number; level: number; name: string;
  desynth?: boolean;                   // (2026-12-10, Akiraheaven) a desynthesis: the item in, its materials out
};
export type Outcome = 'fail' | 'nq' | 'hq1' | 'hq2' | 'hq3';
/** What the launcher's card says about the world and the character's rules (card.craft). */
export type World = { rate: number; hq: number; cap: number; spec: number; modern: boolean; tags: number[]; ahRate: number; ah: boolean };
export const DEFAULT_WORLD: World = { rate: 1, hq: 1, cap: 600, spec: 3200, modern: false, tags: [0, 1, 2, 3], ahRate: 1, ah: true };
export type Skills = { skill: number[]; rank: number[];          // tenths (603 = 60.3) and guild rank, by craft 0-7
  // (2026-12-04) gear worn on the Craft tab (src/toolgear.ts): whole skill points by craft, as the game adds them to the
  // skill a recipe is measured against (not to skill-ups); a guild craft ring in that craft: +1% success, no HQ
  bonus?: number[]; ring?: boolean[] };
/** The skill a recipe is measured against: the real skill plus gear (tenths). */
export const skillFor = (s: Skills, c: number) => s.skill[c] + 10 * (s.bonus?.[c] || 0);

type RawItem = [string, number, number, number, number, number];
type RawRecipe = [number, number, [number, number][], number, number[], number[], number[], number];

export const ITEMS: Record<number, Item> = {};
Object.entries(DATA.items as unknown as Record<string, RawItem>).forEach(([id, v]) => {
  ITEMS[Number(id)] = { id: Number(id), name: v[0], stack: v[1], rare: (v[2] & 1) !== 0, ex: (v[2] & 2) !== 0, shop: v[3], ah: v[4], sell: v[5] };
});
export const KEY_ITEMS = DATA.keyItems as unknown as Record<string, string>;
export const HQ_CRYSTAL_STEP: number = DATA.hqCrystalStep;
export const RECIPES: Recipe[] = (DATA.recipes as unknown as RawRecipe[]).map((r) => {
  const top = r[2].reduce((a, b) => (b[1] > a[1] ? b : a));        // the craft a recipe belongs to: its highest skill
  return { id: r[0], ki: r[1], skills: r[2], crystal: r[3], ingredients: r[4], results: r[5], qty: r[6], tag: r[7],
    craft: top[0], level: top[1], name: ITEMS[r[5][0]]?.name || `Item ${r[5][0]}` };
});
/** (2026-12-10, Akiraheaven: "desynth stuff in the app craftzilla") the era's desynthesis recipes, named after the item
 *  that goes in. The results are the materials, NQ to HQ3 (the server's synth_recipes, Desynth = 1). */
export const DESYNTHS: Recipe[] = ((DATA as { desynth?: unknown }).desynth as RawRecipe[] || []).map((r) => {
  const top = r[2].reduce((a, b) => (b[1] > a[1] ? b : a));
  return { id: r[0], ki: r[1], skills: r[2], crystal: r[3], ingredients: r[4], results: r[5], qty: r[6], tag: r[7],
    craft: top[0], level: top[1], name: ITEMS[r[4][0]]?.name || `Item ${r[4][0]}`, desynth: true };
});
export const RECIPE: Record<number, Recipe> = {};
RECIPES.forEach((r) => { RECIPE[r.id] = r; });
DESYNTHS.forEach((r) => { RECIPE[r.id] = r; });

export const itemName = (id: number) => ITEMS[id]?.name || `Item ${id}`;
/** 4096-4103 Fire, Ice, Wind, Earth, Lightning, Water, Light, Dark (and their HQ crystals). */
export const elementOf = (crystal: number) => (crystal >= 4096 + HQ_CRYSTAL_STEP ? crystal - 4096 - HQ_CRYSTAL_STEP : crystal - 4096) & 7;
export const ELEMENTS = ['Fire', 'Ice', 'Wind', 'Earth', 'Lightning', 'Water', 'Light', 'Dark'];
export const ELEMENT_COLORS = ['#FF5A3C', '#8FE3FF', '#6FE06A', '#E0B050', '#C77DFF', '#4C8DFF', '#FFF6C8', '#7A5CC8'];

export type Rng = () => number;                                   // 0 <= n < 1

// ------------------------------------------------------------------------------------------------ the rules
export const difficulty = (level: number, skill: number) => level - Math.floor(skill / 10);

/** The chance (percent) that one craft's part of a synthesis does not break. */
export function successRate(diff: number): number {
  let rate = 95;
  if (diff >= 4) rate = 80 - 10 * (diff - 3);
  else if (diff >= 1) rate = 95 - 5 * diff;
  return Math.min(rate, 99);
}

/** 0 = no HQ possible (the recipe is above the skill); 1-4 = the HQ tier (0-10, 11-30, 31-50, 51+ levels over). */
export function hqTier(diff: number): number {
  if (diff >= 1) return 0;
  if (diff >= -10) return 1;
  if (diff >= -30) return 2;
  if (diff >= -50) return 3;
  return 4;
}
const HQ_CHANCE = [0, 1.5625, 6.25, 25, 50];

/** (2026-12-10) Desynthesis, as the server's synthutils calculateDesynthResult: each craft's part holds with 40% at or
 *  under the skill, 5% less per level over (1-7), then 10% falling to 0 at 10 over; a craft ring +1% (and no HQ). */
export function desynthRate(diff: number): number {
  if (diff >= 8) return 10 - 10 * (diff - 7) / 3;
  if (diff >= 1) return 40 - 5 * (diff - 1);
  return 40;
}
/** A desynthesis that holds is HQ at 60% (times the world's HQ rate, at most 80%); an HQ goes up to HQ2 at 50% and from
 *  there to HQ3 at a third: NQ / HQ1 / HQ2 / HQ3 = 40 / 30 / 20 / 10% at the era rate. */
export const desynthHqChance = (world: World) => Math.min(60 * world.hq, 80);
export const hqChance = (tier: number, world: World) => Math.min(HQ_CHANCE[tier] * world.hq, 80);

/** The server refuses a recipe more than 15 levels above any of its crafts. */
export const skillOk = (r: Recipe, s: Skills) => r.skills.every(([c, lv]) => skillFor(s, c) >= lv * 10 - 150);

/** The recipe's worst success chance and its HQ chance, for showing (percent). */
export function odds(r: Recipe, s: Skills, world: World): { success: number; hq: number; tier: number } {
  if (r.desynth) {
    let held = 100, ring = false;
    r.skills.forEach(([c, lv]) => {
      held *= Math.max(0, desynthRate(difficulty(lv, skillFor(s, c))) + (s.ring?.[c] ? 1 : 0)) / 100;
      if (s.ring?.[c]) ring = true;
    });
    return { success: held, hq: ring ? 0 : desynthHqChance(world), tier: ring ? 0 : 1 };
  }
  let success = 100, tier = 4;
  let ring = false;
  r.skills.forEach(([c, lv]) => {
    const d = difficulty(lv, skillFor(s, c));
    success *= Math.min(99, successRate(d) + (s.ring?.[c] ? 1 : 0)) / 100;
    tier = Math.min(tier, hqTier(d));
    if (s.ring?.[c]) ring = true;
  });
  return { success, hq: ring ? 0 : hqChance(tier, world), tier: ring ? 0 : tier };
}

/** One synthesis: breaks are checked per craft involved, in craft order (the first one that fails is the failing skill). */
export function rollSynth(r: Recipe, s: Skills, world: World, rng: Rng = Math.random): { outcome: Outcome; failCraft: number } {
  if (r.desynth) return rollDesynth(r, s, world, rng);
  let tier = 4, canHq = true;
  const order = [...r.skills].sort((a, b) => a[0] - b[0]);
  for (const [c, lv] of order) {
    const d = difficulty(lv, skillFor(s, c));
    if (d >= 1) canHq = false;
    if (s.ring?.[c]) canHq = false;
    tier = Math.min(tier, hqTier(d));
    if (rng() * 100 > Math.min(99, successRate(d) + (s.ring?.[c] ? 1 : 0))) return { outcome: 'fail', failCraft: c };
  }
  if (!canHq) return { outcome: 'nq', failCraft: -1 };
  if (rng() * 100 > hqChance(tier, world)) return { outcome: 'nq', failCraft: -1 };
  if (tier <= 1) return { outcome: 'hq1', failCraft: -1 };
  let up = 0;
  for (let tries = 0; tries < (tier === 2 ? 1 : 2); tries++) {
    if (rng() * 100 <= 25) up += 1; else break;
  }
  return { outcome: (['hq1', 'hq2', 'hq3'] as Outcome[])[up], failCraft: -1 };
}

/** (2026-12-10) One desynthesis (the server's calculateDesynthResult, in the same order of rolls). */
export function rollDesynth(r: Recipe, s: Skills, world: World, rng: Rng = Math.random): { outcome: Outcome; failCraft: number } {
  let canHq = true;
  const order = [...r.skills].sort((a, b) => a[0] - b[0]);
  for (const [c, lv] of order) {
    const rate = desynthRate(difficulty(lv, skillFor(s, c))) + (s.ring?.[c] ? 1 : 0);
    if (s.ring?.[c]) canHq = false;
    if (rng() * 100 > rate) return { outcome: 'fail', failCraft: c };
  }
  if (!canHq) return { outcome: 'nq', failCraft: -1 };
  if (rng() * 100 > desynthHqChance(world)) return { outcome: 'nq', failCraft: -1 };
  let up = 0;
  if (rng() * 100 < 50) {
    up = 1;
    if (rng() * 100 < 100 / 3) up = 2;
  }
  return { outcome: (['hq1', 'hq2', 'hq3'] as Outcome[])[up], failCraft: -1 };
}

// Base chance (percent) an ingredient is lost when a synthesis breaks; unlisted materials 50. 0 = always kept.
const LOSS: Record<number, number> = { 489: 0, 722: 100, 860: 100, 1288: 100, 1289: 100, 1290: 100, 1291: 100, 1292: 100, 1409: 100, 2169: 100, 9091: 0 };
/** The ingredients lost in a break (the crystal is always used up). */
export function rollLoss(r: Recipe, rng: Rng = Math.random): number[] {
  const lost: number[] = [];
  r.ingredients.forEach((id) => {
    const base = LOSS[id] ?? 50;
    if (base === 0) return;
    const chance = Math.max(20, Math.min(100, base));
    if (1 + Math.floor(rng() * 100) <= chance) lost.push(id);
  });
  return lost;
}

// Percent chance of +0.1 to +0.5 once a skill-up happens, by how far the recipe is above the skill (0-14+).
const AMOUNT = [[85, 15, 0, 0, 0], [85, 15, 0, 0, 0], [85, 15, 0, 0, 0], [80, 20, 0, 0, 0], [80, 20, 0, 0, 0], [70, 30, 0, 0, 0],
  [70, 30, 0, 0, 0], [60, 40, 0, 0, 0], [60, 40, 0, 0, 0], [50, 40, 10, 0, 0], [40, 40, 20, 0, 0], [40, 40, 20, 0, 0],
  [15, 45, 30, 10, 0], [10, 40, 25, 25, 0], [0, 40, 30, 20, 10]];

export type SkillChange = { craft: number; amount: number };      // tenths; negative = the specialization rule took it

/** The skill-ups of one synthesis. Changes `s.skill` and returns what changed, in the order it happened. */
export function rollSkillUps(r: Recipe, s: Skills, world: World, outcome: Outcome, rng: Rng = Math.random): SkillChange[] {
  const out: SkillChange[] = [];
  const order = [...r.skills].sort((a, b) => a[0] - b[0]);
  for (const [c, level] of order) {
    const max = (s.rank[c] + 1) * 100;
    const have = s.skill[c];
    if (have >= max) continue;
    const base = level - Math.floor(have / 10);
    if (base <= (world.modern ? -11 : 0)) continue;
    if (outcome === 'fail' && (base > 5 || base <= 0)) continue;
    let chance: number;
    if (r.desynth) {
      chance = 0.05;                   // (2026-12-10) the server: retail desynthesis logs, a flat ~5%, break or not
    } else if (world.modern) {
      chance = base > 1 ? base * (3 - Math.log(1.2 + have / 100)) / 5 : (3 - Math.log(1.2 + have / 100)) / (6 - base);
    } else {
      chance = have < 500 ? 0.6 : 0.25;
    }
    chance *= world.rate;
    if (outcome === 'fail' && !r.desynth) chance /= 2;
    if (rng() >= chance) continue;
    let amount = 1;
    if (have < 600) {
      const weights = AMOUNT[Math.max(0, Math.min(14, base))];
      const roll = Math.floor(rng() * 100);
      let sum = 0;
      for (let i = 0; i < weights.length; i++) {
        sum += weights[i];
        if (roll < sum) { amount = i + 1; break; }
      }
    }
    const more = Math.max(0, Math.min(20, Math.floor(world.rate / 5)));       // a rate of 10x and up: bigger skill-ups too
    if (more > 1) amount = Math.min(255, amount + amount * more);
    amount = Math.min(amount, max - have);
    // the specialization rule: points above the common cap are shared by all crafts
    let over = amount, highest = c, highestValue = world.cap;
    if (have + amount > world.cap) {
      for (let i = 0; i < 8; i++) {
        if (s.skill[i] > world.cap) {
          over += s.skill[i] - world.cap;
          if (i !== c && s.skill[i] > highestValue) { highest = i; highestValue = s.skill[i]; }
        }
      }
    }
    s.skill[c] += amount;
    out.push({ craft: c, amount });
    if (over > world.spec) {
      s.skill[highest] -= amount;
      out.push({ craft: highest, amount: -amount });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the shop
export type Offer = { source: 'shop' | 'ah'; price: number };
/** Where one of an item is cheapest to buy: an NPC or guild shop, or the auction house (never for hardcore characters,
 *  and only while the world's auction house simulator is on). null = nobody sells it. */
export function offerOf(id: number, world: World): Offer | null {
  const it = ITEMS[id];
  if (!it) return null;
  let best: Offer | null = it.shop > 0 ? { source: 'shop', price: it.shop } : null;
  if (world.ah && it.ah > 0) {
    let price = Math.max(Math.floor(it.ah * world.ahRate), it.sell + 1);
    if (it.shop > 0 && price > it.shop) price = it.shop;            // (as the simulator: never above the shop's price)
    if (!best || price < best.price) best = { source: 'ah', price };
  }
  return best;
}

// ------------------------------------------------------------------------------------------------ what a craft needs
/** {item: how many} of a recipe's ingredients. */
export function needOf(r: Recipe): Record<number, number> {
  const need: Record<number, number> = {};
  r.ingredients.forEach((id) => { need[id] = (need[id] || 0) + 1; });
  return need;
}

export type Why = 'content' | 'key' | 'skill' | 'rare' | null;
/** Why this character can't make the recipe at all (null = it can, given the materials). */
export function blocked(r: Recipe, s: Skills, world: World, keys: number[], owns: (id: number) => number): Why {
  if (!world.tags.includes(r.tag)) return 'content';
  if (r.ki && !keys.includes(r.ki)) return 'key';
  if (!skillOk(r, s)) return 'skill';
  if (ITEMS[r.results[0]]?.rare && owns(r.results[0]) > 0) return 'rare';
  return null;
}

export const OUTCOME_INDEX: Record<Outcome, number> = { fail: -1, nq: 0, hq1: 1, hq2: 2, hq3: 3 };
/** What a finished synthesis gives: [item, quantity]. */
export const resultOf = (r: Recipe, o: Outcome): [number, number] => {
  const i = Math.max(0, OUTCOME_INDEX[o]);
  return [r.results[i] || r.results[0], r.qty[i] || r.qty[0] || 1];
};
export const fmtSkill = (tenths: number) => (tenths / 10).toFixed(1);

// ------------------------------------------------------------------------------------------------ the workbench
/** What the app keeps per character between reports (saved on the phone). Item keys are item ids as text. */
export type Bench = {
  stock: Record<string, number>;       // the workshop shelf: bought or made here, not in the game (yet)
  used: Record<string, number>;        // the character's own bag items used, not yet sent
  made: Record<string, number>;        // results on their way to the character, not yet sent
  skill: number[];                     // tenths gained (or lost) per craft, not yet sent
  gil: number;                         // gil spent in the shop, not yet sent
  n: number;                           // crafts not yet sent
  earned?: number;                     // (2026-12-06, notsensible) gil from selling here, not yet sent
  sold?: Record<string, number>;       // what was sold, not yet sent (for the launcher's log)
};
export const freshBench = (): Bench => ({ stock: {}, used: {}, made: {}, skill: [0, 0, 0, 0, 0, 0, 0, 0], gil: 0, n: 0 });

/** Everything one craft needs to know, as it is right now. `bags` and `gil` are what the character still has (the card
 *  less everything already used or spent here); craftOnce changes them, the bench and the skills. */
export type Session = {
  world: World; skills: Skills; keys: number[]; bags: Record<number, number>; gil: number; bench: Bench;
  rebuy: boolean; keep: boolean;
  stopAtCap?: boolean;                 // (2026-12-06, Quaiton) auto-craft stops once the recipe gives no more skill-ups
  sellTo?: SellTo | null;              // (2026-12-06, notsensible) results are sold right away instead of kept or sent home
  sellPrized?: boolean;                // (2026-12-22, Hurami: "yeah add it") with sellTo, also sell +1 results
};
export type SellTo = 'npc' | 'ah';
export type Bought = { id: number; n: number; price: number; source: 'shop' | 'ah' };
export type Step =
  | { ok: true; outcome: Outcome; failCraft: number; item: number; qty: number; lost: number[]; ups: SkillChange[]; bought: Bought[]; sold: number }
  | { ok: false; why: Exclude<Why, null> | 'materials' | 'gil' | 'cap'; missing: { id: number; n: number }[]; cost: number };

/** (2026-12-06, Quaiton) True when no craft of the recipe can rise from it any more: each is at its guild rank's cap, or
 *  the recipe is no longer above it (the same rules rollSkillUps uses). */
export function capped(r: Recipe, s: Skills, world: World): boolean {
  return r.skills.every(([c, level]) => {
    const have = s.skill[c];
    return have >= (s.rank[c] + 1) * 100 || level - Math.floor(have / 10) <= (world.modern ? -11 : 0);
  });
}

const add = (m: Record<string, number>, id: number, n: number) => {
  const v = (m[id] || 0) + n;
  if (v > 0) m[id] = v; else delete m[id];
};
export const holding = (x: Session, id: number) => (x.bench.stock[id] || 0) + (x.bags[id] || 0);

/** The crystal a craft would use: the plain one, or its HQ crystal when only that is at hand. */
export function crystalFor(r: Recipe, x: Session): number {
  const hq = r.crystal + HQ_CRYSTAL_STEP;
  return holding(x, r.crystal) > 0 || holding(x, hq) <= 0 ? r.crystal : hq;
}

/** What is missing for one craft: [{id, n}], and what the shop would charge for it (Infinity when nobody sells a part). */
export function shortFor(r: Recipe, x: Session): { missing: { id: number; n: number }[]; cost: number; buy: Bought[] } {
  const need = needOf(r);
  const crystal = crystalFor(r, x);
  need[crystal] = (need[crystal] || 0) + 1;
  const missing: { id: number; n: number }[] = [];
  const buy: Bought[] = [];
  let cost = 0;
  Object.entries(need).forEach(([key, n]) => {
    const id = Number(key);
    const short = n - holding(x, id);
    if (short <= 0) return;
    missing.push({ id, n: short });
    const offer = offerOf(id, x.world);
    if (!offer) { cost = Infinity; return; }
    cost += offer.price * short;
    buy.push({ id, n: short, price: offer.price, source: offer.source });
  });
  return { missing, cost, buy };
}

/** Buy `n` of an item for the shelf. False when nobody sells it or the gil is short. */
export function buy(x: Session, id: number, n: number): Bought | null {
  const offer = offerOf(id, x.world);
  if (!offer || n <= 0 || offer.price * n > x.gil) return null;
  x.gil -= offer.price * n;
  x.bench.gil += offer.price * n;
  add(x.bench.stock, id, n);
  return { id, n, price: offer.price, source: offer.source };
}

/** Take `n` of an item: the shelf first, then the character's bags. */
function take(x: Session, id: number, n: number) {
  const fromShelf = Math.min(n, x.bench.stock[id] || 0);
  if (fromShelf) add(x.bench.stock, id, -fromShelf);
  const rest = n - fromShelf;
  if (rest > 0) {
    x.bags[id] = (x.bags[id] || 0) - rest;
    add(x.bench.used, id, rest);
  }
}

const owns = (x: Session) => (id: number) => holding(x, id) + (x.bench.made[id] || 0);

/** One craft, start to finish. Nothing changes when it can't be made. */
export function craftOnce(r: Recipe, x: Session, rng: Rng = Math.random): Step {
  const why = blocked(r, x.skills, x.world, x.keys, owns(x));
  if (why) return { ok: false, why, missing: [], cost: 0 };
  const short = shortFor(r, x);
  if (short.missing.length && (!x.rebuy || short.cost === Infinity)) return { ok: false, why: 'materials', missing: short.missing, cost: short.cost };
  if (short.cost > x.gil) return { ok: false, why: 'gil', missing: short.missing, cost: short.cost };
  const bought: Bought[] = [];
  short.buy.forEach((b) => { const got = buy(x, b.id, b.n); if (got) bought.push(got); });
  const crystal = crystalFor(r, x);
  const { outcome, failCraft } = rollSynth(r, x.skills, x.world, rng);
  take(x, crystal, 1);
  let lost: number[] = [];
  let item = 0, qty = 0, sold = 0;
  if (outcome === 'fail') {
    lost = rollLoss(r, rng);
    lost.forEach((id) => take(x, id, 1));
  } else {
    r.ingredients.forEach((id) => take(x, id, 1));
    [item, qty] = resultOf(r, outcome);
    // (2026-12-18, Leith Valkyrian: "sells NQ results but keeps HQ"; Hurami: "we should make this the default it wont
    // sell +1") A high quality result that is another item than the normal one (the +1 piece) is never sold by "Sell
    // results": it is kept as results are with the switch off. An HQ that only makes more of the same item is sold.
    // (2026-12-22) "Sell results: auction house, everything" (sellPrized) sells those too.
    const prized = outcome !== 'nq' && item !== r.results[0] && !x.sellPrized;
    if (x.sellTo && !prized && sellPriceOf(item, x.world, x.sellTo) > 0) {
      add(x.bench.stock, item, qty);
      sold = sell(x.bench, item, qty, x.world, x.sellTo);
      x.gil += sold;
    } else {
      add(x.keep ? x.bench.stock : x.bench.made, item, qty);
    }
  }
  const ups = rollSkillUps(r, x.skills, x.world, outcome, rng);
  ups.forEach((u) => { x.bench.skill[u.craft] += u.amount; });
  x.bench.n += 1;
  return { ok: true, outcome, failCraft, item, qty, lost, ups, bought, sold };
}

/** Send things from the shelf home (all of an item, or everything). */
export function sendHome(bench: Bench, id?: number) {
  Object.keys(bench.stock).forEach((key) => {
    if (id !== undefined && Number(key) !== id) return;
    add(bench.made, Number(key), bench.stock[key]);
    delete bench.stock[key];
  });
}

/** (2026-12-06, notsensible) What one of an item fetches when sold from the app: the NPC's price, or the auction house's
 *  going price (as buying there; never for hardcore characters, nor for Exclusive items). 0 = it can't be sold that way. */
export function sellPriceOf(id: number, world: World, to: SellTo): number {
  const it = ITEMS[id];
  if (!it) return 0;
  if (to === 'npc') return it.sell > 0 ? it.sell : 0;
  if (!world.ah || it.ah <= 0 || it.ex) return 0;
  return Math.max(Math.floor(it.ah * world.ahRate), it.sell);
}

/** Sell up to `n` of an item from the shelf. Returns the gil it brought (0 when it can't be sold that way). */
export function sell(bench: Bench, id: number, n: number, world: World, to: SellTo): number {
  const price = sellPriceOf(id, world, to);
  n = Math.min(n, bench.stock[id] || 0);
  if (price <= 0 || n <= 0) return 0;
  add(bench.stock, id, -n);
  bench.earned = (bench.earned || 0) + price * n;
  bench.sold = bench.sold || {};
  add(bench.sold, id, n);
  return price * n;
}

/** The crafts the auto-crafter made while the app was closed: at most CATCHUP_HOURS, until something runs out. */
export function catchUp(r: Recipe, x: Session, sinceMs: number, nowMs: number, rng: Rng = Math.random, max: number = Infinity):
  { steps: Extract<Step, { ok: true }>[]; stopped: Extract<Step, { ok: false }> | null; usedMs: number } {
  const span = Math.max(0, Math.min(nowMs - sinceMs, CATCHUP_HOURS * 3600 * 1000));
  // (2026-12-12, Minx, FalconX51: "craft 12, then stop") max: at most this many crafts, however long the app was away
  const count = Math.min(Math.floor(span / (CRAFT_SECONDS * 1000)), Math.max(0, max));
  const steps: Extract<Step, { ok: true }>[] = [];
  let stopped: Extract<Step, { ok: false }> | null = null;
  for (let i = 0; i < count; i++) {
    if (x.stopAtCap && capped(r, x.skills, x.world)) { stopped = { ok: false, why: 'cap', missing: [], cost: 0 }; break; }
    const step = craftOnce(r, x, rng);
    if (!step.ok) { stopped = step; break; }
    steps.push(step);
  }
  return { steps, stopped, usedMs: steps.length * CRAFT_SECONDS * 1000 };
}
