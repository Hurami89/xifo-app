// HOME > Since you were away (2.0, 2026-12-09, Hurami): what changed for your characters since you last looked, worked
// out on the phone by comparing the characters the launcher synced now with the copy kept when you last read this
// (levels, jobs, crafts, fishing, gil, play time, quests, titles, key items, your squad). "Got it" keeps the new copy.
// The first time there is nothing to compare with, so it only keeps the copy. (2.0) What your auction house orders did
// (the launcher's lines, newer than the last "Got it") shows with each character too.
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { faceOf } from './faces';
import { Btn, C, F, Icon, T, Win } from './ui';
import { Card, JOBS, Market, Pending, jobLine } from './armory';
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

type Props = {
  cards: Card[] | null;
  market?: Market | null;
  pending?: Pending[];
  paired?: boolean;
  selectedName?: string;
  onMe?: () => void;
  onMarket?: () => void;
  pinnedLabel?: string;
  onPlay?: () => void;
};

// The clock is an absolute timestamp. It stays accurate while this tab sleeps and when cards come from cache.
function syncStamp(seconds: number) {
  if (!seconds) return 'Sync time unavailable';
  const t = new Date(seconds * 1000);
  return 'Synced ' + t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' · ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export default function SinceAway({ cards, market, paired = true, selectedName, pending = [], onMe, onMarket, pinnedLabel, onPlay }: Props) {
  const [was, setWas] = useState<Record<string, Snap> | null | undefined>(undefined);
  const [seen, setSeen] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { getJSON<Record<string, Snap> | null>(KEY, null).then(setWas); }, []);
  useEffect(() => { getJSON<number>(SEEN, 0).then(setSeen); }, []);

  const snaps = useMemo(() => Object.fromEntries((paired && cards ? cards : []).map((c) => [c.name, snapOf(c)])), [paired, cards]);
  useEffect(() => {
    if (paired && was === null && cards?.length) {
      setJSON(KEY, snaps);
      setWas(snaps);
    }
  }, [paired, was, cards, snaps]);

  // Group progress and auction results by the character who earned them. Never acknowledge on open.
  const rows = useMemo(() => {
    if (!paired || !cards || !was || seen === null) return [];
    const news = (market?.news || []).filter((n) => n[0] > seen);
    return cards.map((c) => {
      const lines = was[c.name] ? changes(was[c.name], snaps[c.name]) : ['New on this phone'];
      const sales = news.filter((n) => n[1] === c.name).map((n) => n[2]);
      return { name: c.name, lines, sales };
    }).filter((r) => r.lines.length + r.sales.length);
  }, [paired, cards, was, seen, market, snaps]);

  const shortcut = pinnedLabel && onPlay ? (
    <Btn primary wrap label={`Open ${pinnedLabel}  →`} onPress={onPlay} style={st.shortcut}/>
  ) : null;
  if (!paired || !cards?.length) {
    if (!onMe || (paired && !cards)) return null;
    return (
      <Win title="" style={st.box} bodyStyle={st.flush}>
        <Pressable onPress={onMe} accessibilityRole="button" style={({ pressed }) => [st.row, pressed && st.pressed]}>
          <Icon name="person" color={C.accent} size={24} />
          <View style={st.fill}>
            <T style={st.head}>{paired ? 'Sync a character' : 'Pair your launcher'}</T>
            <T style={st.muted}>{paired ? 'Use Sync Now in the launcher, then refresh Me.' : 'Connect your characters, squad and orders.'}</T>
          </View>
          <T style={st.arrow}>›</T>
        </Pressable>
        {shortcut}
      </Win>
    );
  }

  // Home can receive a shared selection. Otherwise show the most recently synced character, never a guessed login.
  const selected = cards.find((c) => c.name === selectedName);
  const c = selected || cards.reduce((a, b) => (b._synced || 0) > (a._synced || 0) ? b : a);
  const jobs = JOBS[c.mjob - 1] ? jobLine(c) : '';
  const waiting = pending.filter((p) => p.char === c.name);
  const orders = waiting.reduce((n, p) => n + (p.market?.buys?.length || 0) + (p.market?.sells?.length || 0), 0);
  const catches = waiting.reduce((n, p) => n + (p.count || 0), 0);
  const updates = rows.reduce((n, r) => n + r.lines.length + r.sales.length, 0);
  const compact = updates > 2 && !expanded;
  const done = () => {
    setJSON(KEY, snaps);
    setWas(snaps);
    const last = Math.max(seen || 0, ...(market?.news || []).map((n) => n[0]));
    setJSON(SEEN, last);
    setSeen(last);
    setExpanded(false);
  };

  const queue = (label: string, action: (() => void) | undefined, destination: string) => (
    <Pressable accessibilityRole={action ? 'button' : undefined} disabled={!action} onPress={action}
      accessibilityLabel={action ? label + '. Open ' + destination : label}
      style={({ pressed }) => [st.queue, pressed && st.pressed]}>
      <View style={st.gem} />
      <T style={[st.fill, st.queued]}>{label}</T>
      {action && <T style={st.arrow}>›</T>}
    </Pressable>
  );

  return (
    <Win title="" style={st.box} bodyStyle={st.flush}>
      <Pressable accessibilityRole={onMe ? 'button' : undefined} onPress={onMe} disabled={!onMe}
        accessibilityHint={onMe ? 'Open My characters' : undefined} style={({ pressed }) => pressed && st.pressed}>
        <LinearGradient colors={C.name === 'aero' ? ['#185A9A', '#093C79'] : C.titleGrad as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={st.row}>
          <View style={st.frame}><Image accessible={false} source={faceOf(c.race, c.face)} style={st.face} /></View>
          <View style={st.fill}>
            <View style={st.identity}>
              <T style={st.name}>{c.name}</T>
              {jobs ? <T style={st.job}>{jobs}</T> : null}
            </View>
            <T style={st.when}>{syncStamp(c._synced)}</T>
          </View>
          {onMe && <T style={[st.arrow, { color: C.titleText }]}>›</T>}
        </LinearGradient>
      </Pressable>
      <View style={st.metrics}>
        {[['Rank', c.rank],['Squad',c.squad?.length],['Gil',c.gil]].map(([label,value]) =>
          <View key={label} style={st.metric}>
            <T style={st.key}>{label}</T>
            <T style={st.value}>{typeof value === 'number' ? value.toLocaleString('en-US') : '—'}</T>
          </View>)}
      </View>
      {shortcut}
      {orders > 0 && queue(`${orders} market order${orders === 1 ? '' : 's'} queued for PLAY`, onMarket, 'Auction House')}
      {catches > 0 && queue(`${catches} catch${catches === 1 ? '' : 'es'} waiting for PLAY`, onMe, 'My characters')}
      {updates > 0 && (
        <View style={st.log}>
          <Pressable onPress={() => setExpanded((v) => !v)} accessibilityRole={updates > 2 ? 'button' : undefined}
            accessibilityState={updates > 2 ? { expanded } : undefined} disabled={updates <= 2} style={st.logHead}>
            <T style={[st.head, st.fill]}>Since you were away</T>
            {updates > 2 && <T style={st.action}>{compact ? `View all (${updates})` : 'Show less'}</T>}
          </Pressable>
          {(compact ? rows.slice(0, 1) : rows).map((r) => (
            <View key={r.name} style={st.char}>
              {cards.length > 1 && <T style={st.charName}>{r.name}</T>}
              {(compact ? r.lines.slice(0, 2) : r.lines).map((line, i) => <T key={i} style={st.line}>{line}</T>)}
              {(compact ? r.sales.slice(0, Math.max(0, 2 - r.lines.length)) : r.sales).map((sale, i) => (
                <T key={'sale' + i} style={st.line}><T style={st.charName}>AH  </T>{sale}</T>
              ))}
            </View>
          ))}
          {!compact && (
            <View style={st.actions}>
              {onMarket && rows.some((r) => r.name === c.name && r.sales.length > 0) && (
                <Pressable onPress={onMarket} accessibilityRole="button" style={st.touch}><T style={st.action}>Auction House ›</T></Pressable>
              )}
              <Pressable onPress={done} accessibilityRole="button" accessibilityLabel="Mark these updates as read" style={st.touch}>
                <Icon name="check" color={C.link} size={14} /><T style={st.action}>Got it</T>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </Win>
  );
}

const st = StyleSheet.create({
  box: { marginBottom: 14 },
  shortcut: {marginHorizontal:12, marginVertical:12},
  metrics:{flexDirection:'row',flexWrap:'wrap',backgroundColor:C.paneBg,paddingHorizontal:15,paddingVertical:9,gap:10},
  metric:{flexGrow:1,alignItems:'flex-start'},
  key:{fontFamily:F.semi,color:C.dim,fontSize:11,textTransform:'uppercase',letterSpacing:1.3},
  value:{fontFamily:F.bold,color:C.ink,fontSize:16,fontVariant:['tabular-nums']},
  flush: { padding: 0 },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 14 },
  fill: { flex: 1, minWidth: 0 },
  frame: { borderWidth: 1, borderColor: C.titleText, borderRadius: 30, padding: 2, backgroundColor: '#10182D' },
  face: { width: 50, height: 50, borderRadius: 25 },
  identity: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  name: { fontFamily: C.titleFont, fontSize: 20, color: C.titleText, flexShrink: 1 },
  job: { fontFamily: F.semi, fontSize: 13, color: '#E5EDFF' },
  when: { fontSize: 12.5, color: '#D4E3FD', marginTop: 2 },
  arrow: { fontFamily: F.semi, fontSize: 23, color: C.link },
  muted: { color: C.dim, fontSize: 13.5, marginTop: 2 },
  queue: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 44, borderTopWidth: 1, borderTopColor: C.rowLine },
  gem: { width: 7, height: 7, backgroundColor: C.accent, transform: [{ rotate: '45deg' }] },
  queued: { fontFamily: F.semi, fontSize: 14, paddingVertical: 7 },
  log: { borderTopWidth: 1, borderTopColor: C.rowLine, paddingHorizontal: 12 },
  logHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingVertical: 5 },
  head: { fontFamily: F.bold, fontSize: 15.5, color: C.accent },
  action: { fontFamily: F.semi, fontSize: 14, color: C.link, flexShrink: 1 },
  char: { paddingBottom: 9 },
  charName: { fontFamily: F.bold, fontSize: 14, color: C.accent },
  line: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 16, borderTopWidth: 1, borderTopColor: C.rowLine },
  touch: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 6, maxWidth: '100%' },
});
