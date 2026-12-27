// Vana'diel weather forecasts, worked out the way the server picks the weather (src/map/weather/stream.cpp and
// schedule.cpp since December 2026, Phoenix a56d69e5): the way retail does it. Nothing is rolled while you play. Every
// group of zones (a pool) has a fixed list of weather changes for a cycle of 2160 Vana'diel days, made from one stream
// of random numbers that is the same on every server, and the cycle repeats. So a forecast is exact: what the pool
// will show on a day, and for how much of it. scripts/make-weather-data.py explains the steps and makes data.ts.
import { POOLS, ZONES, WxPool, WxZone } from './data';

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
// ---- the server's weather clock ----
// Its minute is 2.4f seconds (5033165/2097152 s), a little longer than the calendar's 2.4 s: by 2026 the two clocks are
// about 13 Vana'diel minutes apart. Worked out in whole numbers that stay exact as doubles.
const CYCLE_MINUTES = CYCLE * 1440;
const MINUTE_NUM = 5033165, MINUTE_DEN = 2097152;          // seconds in a minute, as a fraction
const MINUTE_MS = MINUTE_NUM * 1000;                       // times MINUTE_DEN

/** Whole weather minutes since the Vana'diel epoch at an Earth time (ms since 1970). Before the epoch: 0. */
export function weatherMinute(ms: number): number {
  const e = Math.max(0, Math.floor(ms) - BASE * 1000);
  const sec = Math.floor(e / 1000), part = e - sec * 1000;
  const x = sec * MINUTE_DEN;
  let q = Math.floor(x / MINUTE_NUM), r = x - q * MINUTE_NUM;
  if (r < 0) { q--; r += MINUTE_NUM; } else if (r >= MINUTE_NUM) { q++; r -= MINUTE_NUM; }
  return q + (r * 1000 + part * MINUTE_DEN >= MINUTE_MS ? 1 : 0);
}
/** The first Earth millisecond of a weather minute (the opposite of weatherMinute). */
export function weatherMinuteMs(minute: number): number {
  const h = Math.floor(minute / MINUTE_DEN), l = minute - h * MINUTE_DEN;
  const y = l * MINUTE_NUM, yq = Math.floor(y / MINUTE_DEN), yr = y - yq * MINUTE_DEN;
  return BASE * 1000 + h * MINUTE_MS + yq * 1000 + Math.ceil((yr * 1000) / MINUTE_DEN);
}

// ---- a pool's changes over one cycle (the server's rollCycle and WeatherSchedule) ----
type Schedule = { start: Uint32Array; wx: Uint8Array };
const schedules: (Schedule | undefined)[] = [];

function build(p: WxPool): Schedule {
  // the stream of random numbers (mt19937) as it stands at this pool's first roll
  const raw = b64(p.mt);
  const mt = new Uint32Array(624);
  for (let i = 0; i < 624; i++) mt[i] = raw[i * 4] | (raw[i * 4 + 1] << 8) | (raw[i * 4 + 2] << 16) | (raw[i * 4 + 3] << 24);
  let at = raw[2496] | (raw[2497] << 8);
  const next = (): number => {
    if (at >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      at = 0;
    }
    let y = mt[at++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  };
  const ws = p.weathers, n = ws.length, T = p.times;
  const tables = ws.map((w) => b64(w.w));
  const rowSpan = 360 / p.days, colSpan = 1440 / T;
  const weights = new Array<number>(n);
  // the weather of a roll at this minute: the server's weightsAt and pickWeather
  const pick = (minute: number, previous: number, number: number): number => {
    const day = Math.floor(minute / 1440) % 360, time = minute % 1440;
    const rl = Math.floor(day / rowSpan), rr = (rl + 1) % p.days, rrShare = day % rowSpan, rlShare = rowSpan - rrShare;
    const cl = Math.floor(time / colSpan), cr = (cl + 1) % T, crShare = time % colSpan, clShare = colSpan - crShare;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const v = tables[i];
      weights[i] = (v[rl * T + cl] * clShare + v[rl * T + cr] * crShare) * rlShare + (v[rr * T + cl] * clShare + v[rr * T + cr] * crShare) * rrShare;
      total += weights[i];
    }
    let remaining = 0;
    for (let i = 0; i < n; i++) {
      // too unlikely now (under 10/256), or may not follow the weather before it
      if (weights[i] * 256 < total * 10 || !((ws[i].after >>> previous) & 1)) weights[i] = 0;
      remaining += weights[i];
    }
    const share = number % 100000;
    let reached = 0;
    for (let i = 0; i < n; i++) {
      reached += weights[i];
      if (share * remaining < reached * 100000) return i;
    }
    return n - 1;
  };
  const start: number[] = [], wx: number[] = [];
  let cur = Math.max(0, ws.findIndex((w) => w.id === p.initial));
  for (let minute = 0; minute < CYCLE_MINUTES;) {
    const forWeather = next(), forDuration = next();
    next();                                                 // the fade's number
    if (minute > 0) cur = pick(minute, ws[cur].id, forWeather);
    if (!wx.length || wx[wx.length - 1] !== ws[cur].id) { start.push(minute); wx.push(ws[cur].id); }   // a repeat is no change
    minute += ws[cur].dur[0] + (forDuration % ws[cur].dur[1]);
  }
  if (start.length > 1) { start.pop(); wx.pop(); }          // the last change of a cycle never shows
  return { start: Uint32Array.from(start), wx: Uint8Array.from(wx) };
}
function scheduleOf(zone: WxZone): Schedule {
  return schedules[zone.pool] || (schedules[zone.pool] = build(POOLS[zone.pool]));
}
/** A zone's whole cycle: the minute each change starts (counted from the start of the cycle) and the weather it brings. */
export function changesOf(zone: WxZone): { start: Uint32Array; wx: Uint8Array } {
  return scheduleOf(zone);
}
/** The change in force at a minute of the cycle: its place in the schedule. */
function changeAt(s: Schedule, minute: number): number {
  let lo = 0, hi = s.start.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (s.start[mid] <= minute) lo = mid + 1; else hi = mid; }
  return lo - 1;
}

/** The weather a zone has at an Earth time (ms since 1970), as the server has it. */
export function weatherAt(zone: WxZone, ms = Date.now()): Wx {
  const s = scheduleOf(zone);
  return s.wx[changeAt(s, weatherMinute(ms) % CYCLE_MINUTES)];
}
/** The zone's next change after an Earth time: the weather it brings and the Earth time (ms) it starts. A pool that never
 *  changes gives its one weather at the start of the next cycle. */
export function nextChange(zone: WxZone, ms = Date.now()): { wx: Wx; ms: number } {
  const s = scheduleOf(zone), abs = weatherMinute(ms), minute = abs % CYCLE_MINUTES, i = changeAt(s, minute);
  const last = i + 1 >= s.start.length;
  const at = abs - minute + (last ? CYCLE_MINUTES : s.start[i + 1]);
  return { wx: s.wx[last ? 0 : i + 1], ms: weatherMinuteMs(at) };
}
/** How many weather minutes each weather takes between two Earth times. */
function minutesBetween(zone: WxZone, fromMs: number, toMs: number): Map<Wx, number> {
  const s = scheduleOf(zone), out = new Map<Wx, number>();
  let a = weatherMinute(fromMs);
  const b = weatherMinute(toMs);
  while (a < b) {
    const minute = a % CYCLE_MINUTES, i = changeAt(s, minute);
    const until = i + 1 < s.start.length ? s.start[i + 1] : CYCLE_MINUTES;
    const len = Math.min(b - a, until - minute);
    out.set(s.wx[i], (out.get(s.wx[i]) || 0) + len);
    a += len;
  }
  return out;
}
/** Minutes as whole percentages that add up to 100, biggest first; a weather under half a percent is left out. */
function shares(minutes: Map<Wx, number>): Chance[] {
  let total = 0;
  minutes.forEach((m) => { total += m; });
  if (!total) return [];
  const rows = [...minutes.entries()].map(([wx, m]) => ({ wx, m, pct: Math.floor((100 * m) / total), rest: (100 * m) % total }));
  let left = 100 - rows.reduce((sum, r) => sum + r.pct, 0);
  for (const r of [...rows].sort((x, y) => y.rest - x.rest || y.m - x.m || x.wx - y.wx)) { if (left <= 0) break; r.pct++; left--; }
  return rows.filter((r) => r.pct > 0).sort((x, y) => y.pct - x.pct || y.m - x.m || x.wx - y.wx).map((r) => ({ wx: r.wx, pct: r.pct }));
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
/** The weathers a zone has on a Vana'diel day and how much of the day each takes (percent), the longest first. */
export function oddsFor(zone: WxZone, dayNo: number): Chance[] {
  return shares(minutesBetween(zone, dayStartMs(dayNo), dayStartMs(dayNo + 1)));
}
/** The same for one hour of that day: one weather, or two when it changes within the hour. */
export function oddsAt(zone: WxZone, dayNo: number, hour: number): Chance[] {
  const from = dayStartMs(dayNo) + (hour * DAY_MS) / 24;
  return shares(minutesBetween(zone, from, from + DAY_MS / 24));
}
/** How much of a day (0-100) a zone has an element's weather (single or double). */
export function elementChance(zone: WxZone, dayNo: number, el: number): number {
  return oddsFor(zone, dayNo).reduce((s, c) => s + (elementOf(c.wx) === el ? c.pct : 0), 0);
}

export { ZONES };
export type { WxZone };
export const zoneById = (id: number) => ZONES.find((z) => z.id === id) || ZONES[0];

/** Where an element's weather lasts longest today (and the next days), for the Weather Hunt list. */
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
