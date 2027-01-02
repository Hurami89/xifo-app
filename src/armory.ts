// The armory on xiforever.com (dev/armory/armory_service.py in the kit repo): pairing with a launcher, this phone's
// characters (Me tab) and sending portable fishing catches back (Play > Fishing).
import { getRandomBytes } from 'expo-crypto';
import { getJSON, LINKS, setJSON } from './store';

export type Equip = { slot: number; id: number; name: string };
export type Mate = { name: string; race: number; face: number; mjob: number; sjob: number; level: number; role?: string; equip: Equip[] };
export type Card = {
  name: string; race: number; face: number; size: number; nation: number; mjob: number; sjob: number; mlvl: number; slvl: number;
  hp: number; mp: number; jobs: Record<string, number>; equip: Equip[]; crafts: Record<string, { skill: number; rank: number }>;
  rank: number; fame: Record<string, number>; quests: number; titles: number; keyitems: number; playtime: number; gil: number;
  hardcore: { mode: number; dead: boolean; deaths: number; plus?: boolean } | null; squad: Mate[]; world: string;
  fishing: { skill: number; rank: number; cap: number; rate?: number; rods: { id: number; name: string }[];
    bait: { id: number; name: string; qty: number }[]; catches?: number };
  _vis: 'public' | 'link' | 'hidden'; _synced: number; _link: string;
  // (2026-11-25) Tetra Master: unlocked at Luto Mewrilah, the in-game collection (hidden numbers too) and deck
  tetra?: { unlocked: boolean; cards: TmCard[]; deck: number[]; gilRate: number };
  // (2026-12-03) Craftzilla: what the carried bags hold ([item, how many]), the crafting key items, and the world's own
  // crafting rules (skill-up and HQ rates, the specialization cap and points, content switched on, auction house)
  craft?: { bags: [number, number][]; keys: number[]; rate: number; hq: number; cap: number; spec: number; modern: boolean;
    tags: string[]; ahRate: number; ah: boolean };
  // (2026-12-04) the fishing and crafting gear the character owns in the game (src/toolgear.ts): worn on Fish and Craft
  tools?: number[];
};
/** Crafting done in the app, as it is sent: results on their way home, the character's own materials used, skill gained
 *  (tenths, by craft name; negative when the specialization rule took it), gil spent in the shop, how many crafts. */
export type CraftPart = { n: number; made: { item: number; count: number }[]; used: { item: number; count: number }[];
  skills: Record<string, number>; gil: number;
  earned?: number; sold?: { item: number; count: number }[] };   // (2026-12-06, notsensible) gil from selling in the app
export type TmCard = { uid: number; id: number; type: 'P' | 'M' | 'X' | 'A'; arrows: number; atk: number; pdef: number; mdef: number };
export type Pending = { id: string; char: string; made: number; count: number; skill: number; gil: number;
  tetra?: { gil: number; wins: number; upgrades: { uid: number }[] } | null; craft?: CraftPart | null;
  market?: MarketOrders | null };
/** (2.0, 2026-12-09) The world's auction house as the launcher last sent it (launcher_market.snapshot in the kit):
 *  on = [item, stack 0/1, lowest price, how many] for sale; sold = [item, stack, usual price, when]; mine and sales =
 *  [character, item, stack, price, when] of your own characters; items = {id: [stack size, can be sold 1/0]};
 *  news = [when, character, line] of what your phone's orders did. */
export type Market = {
  at: number; on: [number, number, number, number][]; sold: [number, number, number, number][];
  mine: [string, number, number, number, number][]; sales: [string, number, number, number, number][];
  news: [number, string, string][]; items: Record<string, [number, number]>; names: Record<string, string>;
  fees: Partial<Record<'AH_BASE_FEE_SINGLE' | 'AH_BASE_FEE_STACKS' | 'AH_TAX_RATE_SINGLE' | 'AH_TAX_RATE_STACKS' | 'AH_MAX_FEE' | 'AH_LIST_LIMIT', number>>;
  // (2026-12-11, Dragus) from a newer launcher and hub: info[id] = [the game's auction house category, level, jobs as
  // bits], hist = the last sales [item, stack, price, when], stats[id] = one line of what a piece of gear gives
  info?: Record<string, [number, number, number]>; hist?: [number, number, number, number][]; stats?: Record<string, string>;
};
export type BuyOrder = { item: number; stack: 0 | 1; price: number; count: number; name?: string };
export type SellOrder = BuyOrder & { bag: string };
export type MarketOrders = { buys: BuyOrder[]; sells: SellOrder[] };

export const JOBS = ['WAR', 'MNK', 'WHM', 'BLM', 'RDM', 'THF', 'PLD', 'DRK', 'BST', 'BRD', 'RNG', 'SAM', 'NIN', 'DRG', 'SMN', 'BLU',
  'COR', 'PUP', 'DNC', 'SCH', 'GEO', 'RUN'];
export const ERA_JOBS = JOBS.slice(0, 18);
export const RACES: Record<number, [string, string]> = { 1: ['Hume', 'Male'], 2: ['Hume', 'Female'], 3: ['Elvaan', 'Male'],
  4: ['Elvaan', 'Female'], 5: ['Tarutaru', 'Male'], 6: ['Tarutaru', 'Female'], 7: ['Mithra', 'Female'], 8: ['Galka', 'Male'] };
export const NATIONS = ["San d'Oria", 'Bastok', 'Windurst'];
export const MODES: Record<number, string> = { 1: 'Iron', 2: 'Steel', 3: 'Silver', 4: 'Randomized', 6: 'Era' };
/** (2026-12-19) Era+ is an Era character (mode 6) with plus, which the launcher sends since v0.5.2. */
export function modeName(hc: { mode: number; plus?: boolean }): string {
  return hc.mode === 6 && hc.plus ? 'Era+' : MODES[hc.mode] || '';
}

export const jobLine = (c: { mjob: number; mlvl: number; sjob: number; slvl: number }) =>
  `${JOBS[c.mjob - 1]}${c.mlvl}` + (c.sjob ? `/${JOBS[c.sjob - 1]}${c.slvl}` : '');

export async function siteUrl(): Promise<string> {
  return ((await getJSON<string>('armory.url', '')) || LINKS.website).replace(/\/+$/, '');
}

export async function phoneKey(): Promise<string> {
  const have = await getJSON<string>('armory.phone', '');
  if (/^[0-9a-f]{32}$/.test(have)) return have;
  const key = Array.from(getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
  await setJSON('armory.phone', key);
  return key;
}

export async function call(path: string, body?: unknown, timeoutMs = 20000): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch((await siteUrl()) + '/armory/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Armory-Phone': await phoneKey() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 403) return { error: data?.error || 'This phone is not paired.', unpaired: true };
    if (!res.ok) return { error: data?.error || `xiforever.com answered ${res.status}.` };
    if (!data || typeof data !== 'object') return { error: 'The armory sent an unreadable response.' };
    return data;
  } catch {
    return { error: "Can't reach xiforever.com. Check your connection.", offline: true };
  } finally {
    clearTimeout(t);
  }
}

export async function claim(code: string): Promise<{ ok?: boolean; names?: string[]; error?: string }> {
  return call('/claim', { code });
}

export async function me(canCache: () => boolean = () => true): Promise<{ cards?: Card[]; pending?: Pending[]; market?: Market | null; error?: string; unpaired?: boolean; offline?: boolean }> {
  const out = await call('/me');
  if (out.cards && canCache()) await setJSON('armory.me', { cards: out.cards, pending: out.pending || [], market: out.market || null, at: Date.now() });
  return out;
}

export async function cachedMe(): Promise<{ cards: Card[]; pending: Pending[]; market?: Market | null; at: number } | null> {
  return getJSON('armory.me', null);
}

/** (2026-12-03, Hurami: Fish and Craft showed different gil) Gil the OTHER Play-tab game spent for this character on
 * this phone that xiforever.com doesn't list yet: Fish's unsent bait money, Craftzilla's bench, and either one's
 * report still being sent (unless `listed` already holds it). Each screen takes it off the card's gil, so both show
 * the same. */
export async function spentElsewhere(game: 'fish' | 'craft', who: string, listed: Set<string>): Promise<number> {
  const s: any = await getJSON<any>(game + '.' + who, null);
  if (!s) return 0;
  const out = s.outbox && !listed.has(s.outbox.id) ? s.outbox : null;
  // (2026-12-07, Quaiton) Craftzilla's sales count too: gil from selling there, not sent yet, is spendable here (a
  // negative result = more earned than spent)
  if (game === 'craft') {
    const n = (s.bench?.gil || 0) + (out?.craft?.gil || 0) - (s.bench?.earned || 0) - (out?.craft?.earned || 0);
    return Number(n) || 0;
  }
  const n = (s.unsent?.gil || 0) + (out?.gil || 0);
  return Math.max(0, Number(n) || 0);
}

export type Report = { id: string; char: string; catches: { item: number; count: number; name: string }[]; skill: number;
  gil: number; gilFound: number; bait: { item: number; count: number }[];
  tetra?: { gil: number; wins: number; played: number; upgrades: { uid: number; id: number; type: string }[] };
  craft?: CraftPart; market?: MarketOrders };

// Older hubs clip each catch row to 999 and bait row to 9999. Split rows, not
// reports, so a retry uses the same ID and applies skill and gil only once.
function reportRows<T extends { count: number }>(rows: T[], limit: number, perRow: number): T[] | null {
  const parts: T[] = [];
  for (const row of rows) {
    const n = row.count;
    if (!Number.isSafeInteger(n) || n < 1 || n > (limit - parts.length) * perRow) return null;
    for (let left = n; left > 0; left -= perRow) {
      parts.push({ ...row, count: Math.min(left, perRow) });
    }
  }
  return parts;
}

export async function sendReport(r: Report): Promise<{ ok?: boolean; again?: boolean; error?: string; offline?: boolean }> {
  const catches = reportRows(r.catches, 300, 999);
  const bait = reportRows(r.bait, 40, 9999);
  if (!catches || !bait) {
    return { error: 'The catch or bait list is invalid or too large. Keep your app data and contact support.' };
  }
  return call('/fish', { ...r, catches, bait });
}

// (2026-12-10) Recruits (bot players that belong to one of your characters): their own merit points and merits, as the
// launcher last sent them (src/RecruitMerits.tsx). `queued` = upgrades waiting for the game (+2, -1).
export type RecruitMerit = { id: number; label: string; count: number; max: number; next: number; queued: number };
export type RecruitGroup = { key: string; name: string; merits: RecruitMerit[] };
export type Recruit = { id: number; owner: number; char: string; name: string; job: string; level: number; points: number;
  most: number; limit: number; mode: number; at: number; status: string; results: string[]; waiting: number; groups: RecruitGroup[] };
export type Recruits = { recruits?: Recruit[]; at?: number; now?: number; notes?: string[]; ok?: boolean; error?: string;
  unpaired?: boolean; offline?: boolean };

export async function recruits(): Promise<Recruits> {
  return call('/recruits');
}

/** One merit of one recruit, up (+1) or down (-1). The game carries it out; the answer is the list as it stands now. */
export async function recruitWish(bot: number, merit: number, delta: number): Promise<Recruits> {
  return call('/recruits/wish', { bot, merit, delta });
}

// (2026-12-15) Gear changes from Me: what a character and its squad mates wear and could wear, as the GAME last wrote it
// (the server's app_gear.lua, through the launcher), and the changes picked here that wait for the game. Nothing here
// changes gear itself: a change goes to xiforever.com, the launcher passes it on while the game runs, and the game puts the
// piece on with its own checks (within a minute when the character is logged in, else at its next login).
// who 0 = the character itself, else the squad mate's slot; worn and opts are by equip slot (0 Main ... 15 Back).
export type GearWho = { who: number; name: string; job: number; level: number; worn: Record<string, number>; opts: Record<string, number[]> };
export type GearWish = { id: number; char: string; who: number; slot: number; item: number; at: number };
export type GearResult = { id: number; char: string; who: number; slot: number; item: number; ok: boolean; text: string; at: number };
export type GearView = { char?: { name: string; at: number; who: GearWho[] } | null; items?: Record<string, [number, string]>;
  waiting?: GearWish[]; results?: GearResult[]; notes?: string[]; at?: number; now?: number;
  ok?: boolean; error?: string; unpaired?: boolean; offline?: boolean };

export async function gearGet(char: string): Promise<GearView> {
  return call('/gear?char=' + encodeURIComponent(char), undefined, 12000);
}

/** item 0 = take off what is worn in that slot. The answer is the character's view as it stands now. */
export async function gearWish(char: string, who: number, slot: number, item: number): Promise<GearView> {
  return call('/gear/wish', { char, who, slot, item }, 12000);
}

// (2026-12-12) The Tackle Shop's bait and lures of one character, the same on every paired device (src/fishing/tackle.ts).
// An older xiforever.com answers with an error: the tackle then stays on this device, as before.
export type TackleBox = { ok?: boolean; exists?: boolean; bait?: Record<string, number>; rev?: number; error?: string;
  unpaired?: boolean; offline?: boolean };

export async function tackleGet(char: string): Promise<TackleBox> {
  return call('/tackle?char=' + encodeURIComponent(char), undefined, 8000);
}

/** One change (bought +n, used -n); `id` makes it count once however often it is sent. */
export async function tackleChange(char: string, id: string, delta: Record<string, number>): Promise<TackleBox> {
  return call('/tackle', { char, id, delta }, 12000);
}

export const newId = () => 'f' + Array.from(getRandomBytes(10), (b) => b.toString(16).padStart(2, '0')).join('');
