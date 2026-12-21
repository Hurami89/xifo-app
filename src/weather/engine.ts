// Vana'diel weather forecasts, worked out the way the server picks the weather (src/map/zone.cpp UpdateWeather):
// each zone has a 2160-day pattern; on a day, every 3-30 Earth minutes the server rolls 50% "normal", 35% "common",
// 15% "rare" weather from that day's three. Outside towns, a clear / sunny / cloudy / foggy roll between 2:00 and 7:00
// turns into fog. So a forecast is honest odds, not a promise, just like the real thing on TV.
import { TABLES, ZONES, WxZone } from './data';

export const BASE = 1009810800;     // Vana'diel epoch, unix seconds (Earth 2002-01-01 00:00 JST)
export const DAY_MS = 3456000;      // one Vana'diel day = 57.6 Earth minutes
export const CYCLE = 2160;

export type Wx = number; // the server's weather ids, 0-19
export const WX_NAME = ['Clear', 'Sunshine', 'Clouds', 'Fog', 'Hot Spell', 'Heat Wave', 'Rain', 'Squall', 'Dust Storm', 'Sand Storm',
  'Wind', 'Gales', 'Snow', 'Blizzards', 'Thunder', 'Thunderstorms', 'Auroras', 'Stellar Glare', 'Gloom', 'Darkness'];
export const WX_KEY = ['clear', 'sun', 'clouds', 'fog', 'hot', 'heatwave', 'rain', 'squall', 'dust', 'sandstorm', 'wind', 'gales', 'snow',
  'blizzard', 'thunder', 'tstorm', 'aurora', 'glare', 'gloom', 'darkness'];
/** Element of each weather (ids 4-19 come in pairs: single then double weather). */
export const ELEMENTS = ['Fire', 'Water', 'Earth', 'Wind', 'Ice', 'Lightning', 'Light', 'Dark'];
export const ELEMENT_COLORS = ['#FF6A3D', '#4EA2FF', '#D9A441', '#5FD36B', '#9FE8FF', '#C58BFF', '#FFF2A8', '#8C7BB8'];
export function elementOf(w: Wx): number { return w >= 4 ? Math.floor((w - 4) / 2) : -1; }
export function isDouble(w: Wx): boolean { return w >= 4 && (w - 4) % 2 === 1; }
export const DAYS = ['Firesday', 'Earthsday', 'Watersday', 'Windsday', 'Iceday', 'Lightningday', 'Lightsday', 'Darksday'];
export const DAY_ELEMENT = [0, 2, 1, 3, 4, 5, 6, 7];

const decoded: (Uint16Array | null)[] = TABLES.map(() => null);
function b64(s: string): Uint8Array {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const out = new Uint8Array(Math.floor((s.length * 3) / 4) - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0));
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const n = (A.indexOf(s[i]) << 18) | (A.indexOf(s[i + 1]) << 12) | ((A.indexOf(s[i + 2]) & 63) << 6) | (A.indexOf(s[i + 3]) & 63);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}
function table(i: number): Uint16Array {
  let t = decoded[i];
  if (!t) {
    const b = b64(TABLES[i]);
    t = new Uint16Array(CYCLE);
    for (let d = 0; d < CYCLE; d++) t[d] = b[d * 2] | (b[d * 2 + 1] << 8);
    decoded[i] = t;
  }
  return t;
}

/** Vana'diel day number (since the epoch) and time of that day. */
export function vanaClock(ms = Date.now()) {
  // Use integer Earth milliseconds. A seconds round trip can show 23:59 exactly at midnight.
  const vmin = Math.floor((ms - BASE * 1000) / (DAY_MS / 1440));
  const dayNo = Math.floor(vmin / 1440);
  const inDay = vmin - dayNo * 1440;
  return { dayNo, hour: Math.floor(inDay / 60), minute: Math.floor(inDay % 60), weekday: ((dayNo % 8) + 8) % 8 };
}
/** Earth time (ms) when Vana'diel day dayNo starts. */
export const dayStartMs = (dayNo: number) => BASE * 1000 + dayNo * DAY_MS;

export type Chance = { wx: Wx; pct: number };
/** The day's three weathers, merged into odds, likeliest first. */
export function oddsFor(zone: WxZone, dayNo: number): Chance[] {
  const v = table(zone.table)[((dayNo % CYCLE) + CYCLE) % CYCLE];
  const add = new Map<number, number>();
  const put = (w: number, p: number) => add.set(w, (add.get(w) || 0) + p);
  put(v >> 10, 50); put((v >> 5) & 31, 35); put(v & 31, 15);
  return [...add.entries()].map(([wx, pct]) => ({ wx, pct })).sort((a, b) => b.pct - a.pct);
}
/** Odds at an hour: outside towns, 2:00-7:00 turns calm weather into fog (as the server does). */
export function oddsAt(zone: WxZone, dayNo: number, hour: number): Chance[] {
  const o = oddsFor(zone, dayNo);
  if (zone.town || hour < 2 || hour >= 7) return o;
  let fog = 0;
  const rest = o.filter((c) => { if (c.wx < 4) { fog += c.pct; return false; } return true; });
  return fog ? [{ wx: 3, pct: fog }, ...rest].sort((a, b) => b.pct - a.pct) : o;
}
/** Chance (0-100) of an element's weather (single or double) on a day. */
export function elementChance(zone: WxZone, dayNo: number, el: number): number {
  return oddsFor(zone, dayNo).reduce((s, c) => s + (elementOf(c.wx) === el ? c.pct : 0), 0);
}

export { ZONES };
export type { WxZone };
export const zoneById = (id: number) => ZONES.find((z) => z.id === id) || ZONES[0];

/** Where an element's weather is likeliest today (and the next days), for the Weather Hunt list. */
export function hunt(el: number, fromDay: number, days = 3, double = false) {
  const res: { zone: WxZone; day: number; pct: number; wx: Wx }[] = [];
  for (const z of ZONES) {
    for (let d = 0; d < days; d++) {
      for (const c of oddsFor(z, fromDay + d)) {
        if (elementOf(c.wx) !== el || (double && !isDouble(c.wx))) continue;
        res.push({ zone: z, day: fromDay + d, pct: c.pct, wx: c.wx });
      }
    }
  }
  return res.sort((a, b) => a.day - b.day || b.pct - a.pct || (isDouble(b.wx) ? 1 : 0) - (isDouble(a.wx) ? 1 : 0));
}

/** (2026-12-15, Hurami: "is moon phase in the weather app, if not it should be") The moon, the way the server works it
 *  out (vana_time.h moon::get_phase / get_direction and fishingutils GetMoonPhase): an 84-day cycle, percent 0-100. */
export const MOON_NAMES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
export function moonOf(dayNo: number): { pct: number; waxing: boolean; name: string } {
  const m = (((dayNo + 886 * 360 + 26) % 84) + 84) % 84;
  const pct = Math.round(m >= 42 ? (100 * (m - 42)) / 42 : 100 * (1 - m / 42));
  const dir = m === 0 || m === 42 ? 0 : m < 42 ? 1 : 2; // 1 waning, 2 waxing
  let i = 0;
  if (pct <= 5 || (pct <= 10 && dir === 1)) i = 0;
  else if (pct >= 7 && pct <= 38 && dir === 2) i = 1;
  else if (pct >= 40 && pct <= 55 && dir === 2) i = 2;
  else if (pct >= 57 && pct <= 88 && dir === 2) i = 3;
  else if (pct >= 95 || (pct >= 90 && dir === 2)) i = 4;
  else if (pct >= 62 && pct <= 93 && dir === 1) i = 5;
  else if (pct >= 45 && pct <= 60 && dir === 1) i = 6;
  else if (pct >= 12 && pct < 43 && dir === 1) i = 7;
  else i = dir === 2 ? (pct < 50 ? 1 : 3) : (pct < 50 ? 7 : 5);
  return { pct, waxing: dir === 2, name: MOON_NAMES[i] };
}
