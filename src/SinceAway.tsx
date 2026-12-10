// HOME > Since you were away (2.0, 2026-12-09, Hurami): what changed for your characters since you last looked, worked
// out on the phone by comparing the characters the launcher synced now with the copy kept when you last read this
// (levels, jobs, crafts, fishing, gil, play time, quests, titles, key items, your squad). "Got it" keeps the new copy.
// The first time there is nothing to compare with, so it only keeps the copy. (2.0) What your auction house orders did
// (the launcher's lines, newer than the last "Got it") shows with each character too.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Btn, C, F, T, Win } from './ui';
import { Card, JOBS, Market } from './armory';
import { getJSON, setJSON } from './store';

const KEY = 'away.last';
const SEEN = 'away.market';
const CRAFTS = ['Woodworking', 'Smithing', 'Goldsmithing', 'Clothcraft', 'Leathercraft', 'Bonecraft', 'Alchemy', 'Cooking'];

/** The part of a character worth comparing, small enough to keep. */
export type Snap = {
  jobs: Record<string, number>; crafts: Record<string, number>; fishing: number; gil: number; playtime: number;
  quests: number; titles: number; keyitems: number; rank: number; squad: Record<string, string>; synced: number;
};

export function snapOf(c: Card): Snap {
  const crafts: Record<string, number> = {};
  for (const k of CRAFTS) crafts[k] = c.crafts?.[k]?.skill || 0;
  const squad: Record<string, string> = {};
  for (const m of c.squad || []) squad[m.name] = `${JOBS[m.mjob - 1] || '?'}${m.level}`;
  return { jobs: { ...(c.jobs || {}) }, crafts, fishing: c.fishing?.skill || 0, gil: c.gil || 0, playtime: c.playtime || 0,
    quests: c.quests || 0, titles: c.titles || 0, keyitems: c.keyitems || 0, rank: c.rank || 0, squad, synced: c._synced || 0 };
}

const hm = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.max(1, Math.floor(s / 60))}m`);
const plus = (n: number, what: string, many = what + 's') => `${n > 0 ? '+' : ''}${n} ${Math.abs(n) === 1 ? what : many}`;

/** The lines for one character: what is different between then and now. Exported for the tests. */
export function changes(was: Snap, now: Snap): string[] {
  const out: string[] = [];
  for (const j of Object.keys(now.jobs)) {
    const a = was.jobs[j] || 0, b = now.jobs[j] || 0;
    if (b > a) out.push(a ? `${j} ${a} → ${b}` : `${j} unlocked (level ${b})`);
  }
  for (const k of CRAFTS) {
    const a = was.crafts[k] || 0, b = now.crafts[k] || 0;
    if (b - a >= 0.1) out.push(`${k} ${a.toFixed(1)} → ${b.toFixed(1)}`);
  }
  if (now.fishing - was.fishing >= 0.1) out.push(`Fishing ${was.fishing.toFixed(1)} → ${now.fishing.toFixed(1)}`);
  if (now.rank > was.rank) out.push(`Nation rank ${was.rank} → ${now.rank}`);
  const gil = now.gil - was.gil;
  if (gil) out.push(`${gil > 0 ? '+' : '−'}${Math.abs(gil).toLocaleString('en-US')} gil (now ${now.gil.toLocaleString('en-US')})`);
  if (now.quests > was.quests) out.push(plus(now.quests - was.quests, 'quest') + ' completed');
  if (now.titles > was.titles) out.push(plus(now.titles - was.titles, 'title'));
  if (now.keyitems > was.keyitems) out.push(plus(now.keyitems - was.keyitems, 'key item'));
  for (const [name, job] of Object.entries(now.squad)) {
    if (!(name in was.squad)) out.push(`${name} joined your squad (${job})`);
    else if (was.squad[name] !== job) out.push(`${name}: ${was.squad[name]} → ${job}`);
  }
  const played = now.playtime - was.playtime;
  if (out.length && played >= 60) out.push(`Played ${hm(played)}`);
  return out;
}

export default function SinceAway({ cards, market }: { cards: Card[] | null; market?: Market | null }) {
  const [was, setWas] = useState<Record<string, Snap> | null | undefined>(undefined);
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => { getJSON<Record<string, Snap> | null>(KEY, null).then(setWas); }, []);
  useEffect(() => { getJSON<number>(SEEN, 0).then(setSeen); }, []);
  const news = seen === null ? [] : (market?.news || []).filter((n) => n[0] > seen);

  // the first time: keep a copy to compare with next time, show nothing
  useEffect(() => {
    if (was === null && cards && cards.length) {
      const snap = Object.fromEntries(cards.map((c) => [c.name, snapOf(c)]));
      setJSON(KEY, snap);
      setWas(snap);
    }
  }, [was, cards]);

  if (!cards || !cards.length || !was) return null;
  const rows = cards.map((c) => ({ name: c.name, lines: [...(was[c.name] ? changes(was[c.name], snapOf(c)) : [`${c.name} is new on this phone`]),
    ...news.filter((n) => n[1] === c.name).map((n) => `Auction House: ${n[2]}`)] }))
    .filter((r) => r.lines.length);
  if (!rows.length) return null;
  const done = () => {
    const snap = Object.fromEntries(cards.map((c) => [c.name, snapOf(c)]));
    setJSON(KEY, snap);
    setWas(snap);
    const last = Math.max(seen || 0, ...(market?.news || []).map((n) => n[0]));
    setJSON(SEEN, last);
    setSeen(last);
  };
  return (
    <Win title="Since you were away" style={{ marginBottom: 12 }}>
      {rows.map((r) => (
        <View key={r.name} style={st.char}>
          <T style={st.name}>{r.name}</T>
          {r.lines.map((l, i) => <T key={i} style={st.line}>• {l}</T>)}
        </View>
      ))}
      <View style={{ alignItems: 'flex-start', marginTop: 6 }}><Btn small primary label="Got it" onPress={done} /></View>
    </Win>
  );
}

const st = StyleSheet.create({
  char: { marginBottom: 8 },
  name: { fontFamily: F.bold, fontSize: 16, color: C.accent, marginBottom: 2 },
  line: { fontSize: 14, lineHeight: 20 },
});
