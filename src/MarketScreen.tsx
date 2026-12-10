// MARKET (2.0, 2026-12-09, Hurami): one place for what your character owns and the Auction House.
//   My bags: every bag at the last sync (inventory, Mog Safe, Storage, Locker, Satchel, Sack, Case, the wardrobes) and
//            XITrove when it is on, in one list with search and a bag filter. A launcher from before 2.0 only sends the
//            bags you carry for crafting; then that is what shows. Tap an item to put it on the auction house.
//   Auction House: what is for sale in your world at the last sync (lowest price, how many, the usual price), your own
//            listings and sales, and what your orders did. Buying and selling go home like a catch or a craft: the
//            launcher takes them in at PLAY with the game's own rules (fees, no NoAuction items, never what is worn, no
//            auction house for Iron, Steel or Silver) and the result shows here and in Since you were away.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Btn, C, F, Field, Icon, Seg, T, Win } from './ui';
import { Card, Market, MarketOrders, Pending, newId, sendReport, siteUrl } from './armory';
import { itemName } from './crafting/engine';
import { ItemIcon, PairBox } from './MeScreen';
import { LINKS } from './store';

export type Side = 'bags' | 'ah';
export const SIDES: { id: Side; label: string }[] = [{ id: 'bags', label: 'My bags' }, { id: 'ah', label: 'Auction House' }];
type AhView = 'browse' | 'selling' | 'history';
const AH_VIEWS: { id: AhView; label: string }[] = [{ id: 'browse', label: 'For sale' }, { id: 'selling', label: 'My listings' }, { id: 'history', label: 'History' }];
const BAD = '#c0392b';
const GOOD = '#2e8b3a';
const FEES = { AH_BASE_FEE_SINGLE: 1, AH_BASE_FEE_STACKS: 4, AH_TAX_RATE_SINGLE: 1.0, AH_TAX_RATE_STACKS: 0.5, AH_MAX_FEE: 10000 };

/** One stack: item, how many, which bag it is in (the launcher's name for it). */
export type Stack = { id: number; name?: string; count: number; bag: string };

/** Every stack of a character, newest launcher (card.bags) first, else the crafting bags (card.craft.bags). */
export function stacksOf(c: Card): Stack[] {
  const all = (c as any).bags as { bag: string; items: [number, number, string?][] }[] | undefined;
  if (Array.isArray(all)) {
    return all.flatMap((b) => (b.items || []).map(([id, count, name]) => ({ id, count, name, bag: b.bag })));
  }
  return (c.craft?.bags || []).map(([id, count]) => ({ id, count, bag: 'Carried' }));
}

/** Search and bag filter; the same item in several bags stays one row per bag. Exported for the tests. */
export function filterStacks(stacks: Stack[], text: string, bag: string): Stack[] {
  const q = text.trim().toLowerCase();
  return stacks
    .filter((s) => (bag === 'All' || s.bag === bag) && (!q || (s.name || itemName(s.id)).toLowerCase().includes(q)))
    .sort((a, b) => (a.name || itemName(a.id)).localeCompare(b.name || itemName(b.id)) || a.bag.localeCompare(b.bag));
}

// ------------------------------------------------------------------------------------------------ auction house rules
export const gilText = (n: number) => `${Math.round(n).toLocaleString('en-US')} gil`;
export const nameIn = (m: Market | null | undefined, id: number) => m?.names?.[String(id)] || itemName(id);

/** The game's listing fee: base + price × tax rate %, at most AH_MAX_FEE (the server's map settings). */
export function listingFee(price: number, stack: number, fees: Market['fees'] = {}): number {
  const f = { ...FEES, ...fees };
  const base = stack ? f.AH_BASE_FEE_STACKS : f.AH_BASE_FEE_SINGLE;
  const rate = stack ? f.AH_TAX_RATE_STACKS : f.AH_TAX_RATE_SINGLE;
  return Math.min(f.AH_MAX_FEE, base + Math.floor((price * rate) / 100));
}

export type AhRow = { id: number; stack: number; name: string; price: number; count: number; usual: number };

/** What is for sale, with the usual price beside it, searched by name. Exported for the tests. */
export function ahRows(m: Market | null | undefined, text: string): AhRow[] {
  if (!m) return [];
  const usual = new Map(m.sold.map(([i, s, p]) => [`${i}:${s}`, p]));
  const q = text.trim().toLowerCase();
  return m.on
    .map(([id, stack, price, count]) => ({ id, stack, price, count, usual: usual.get(`${id}:${stack}`) || 0, name: nameIn(m, id) }))
    .filter((r) => !q || r.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name) || a.stack - b.stack);
}

/** Gil this character has for the auction house: the card's, less what orders still waiting for PLAY may spend. */
export function gilFree(c: Card, pending: Pending[], fees: Market['fees'] = {}): number {
  let spend = 0;
  for (const p of pending) {
    if (p.char !== c.name || !p.market) continue;
    for (const b of p.market.buys) spend += b.price * b.count;
    for (const s of p.market.sells) spend += listingFee(s.price, s.stack, fees) * s.count;
  }
  return Math.max(0, (c.gil || 0) - spend);
}

/** A price typed in: whole gil, 1 to 999,999,999, or 0 when it isn't one. */
export const priceOf = (text: string) => {
  const n = Number(text.replace(/[^0-9]/g, ''));
  return n >= 1 && n <= 999999999 ? n : 0;
};

async function send(c: Card, market: MarketOrders): Promise<string> {
  const out = await sendReport({ id: newId(), char: c.name, catches: [], skill: 0, gil: 0, gilFound: 0, bait: [], market });
  if (out.ok) return '';
  return out.offline ? 'No connection: nothing was sent. Try again when you are online.' : out.error || 'That did not go through.';
}

const ago = (t: number) => {
  const s = Math.max(0, Date.now() / 1000 - t);
  return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
};

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  return (
    <View style={st.stepper}>
      <Btn small label="−" disabled={value <= 1} onPress={() => onChange(Math.max(1, value - 1))} />
      <T style={st.stepNum}>{value}</T>
      <Btn small label="+" disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
}

/** Buy one line of the auction house: how many, the most you'll pay each, then Buy. */
function BuyPanel({ c, row, free, done }: { c: Card; row: AhRow; free: number; done: (msg: string) => void }) {
  const [n, setN] = useState(1);
  const [cap, setCap] = useState(String(row.price));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const price = priceOf(cap);
  const total = price * n;
  const short = total > free;
  const buy = async () => {
    setBusy(true);
    setErr('');
    const e = await send(c, { buys: [{ item: row.id, stack: row.stack ? 1 : 0, price, count: n, name: row.name }], sells: [] });
    setBusy(false);
    if (e) setErr(e);
    else done(`Order sent: ${n} × ${row.name}${row.stack ? ' (stack)' : ''} at up to ${gilText(price)} each. It is bought at your next PLAY.`);
  };
  return (
    <View style={st.panel}>
      <View style={st.panelRow}><T style={st.label}>How many</T><Stepper value={n} max={Math.min(12, row.count)} onChange={setN} /></View>
      <View style={st.panelRow}>
        <T style={st.label}>Pay up to (each)</T>
        <Field boxStyle={{ width: 130 }} value={cap} onChangeText={setCap} keyboardType="number-pad" accessibilityLabel="Most to pay for each" />
      </View>
      <T style={[st.small, short && { color: BAD }]}>
        {price ? `At most ${gilText(total)}. You have ${gilText(free)}${short ? ': not enough.' : '.'}` : 'Type a price.'}
      </T>
      <T style={st.small}>The cheapest ones at your price or less are bought. If someone else buys them first, you pay nothing.</T>
      {err ? <T style={[st.small, { color: BAD }]}>{err}</T> : null}
      <View style={{ alignItems: 'flex-start', marginTop: 6 }}>
        <Btn small primary label={busy ? 'Sending…' : 'Buy'} disabled={busy || !price || short} onPress={buy} />
      </View>
    </View>
  );
}

/** (2026-12-10, Fishsticks) how many of one bag item are already in listings waiting to go home, so the same items
 *  can't be listed twice before the game has taken them out of the bag. A stack listing holds a whole stack. */
export function queuedOf(pending: Pending[], char: string, bag: string, id: number, m: Market | null): number {
  const size = (m?.items[String(id)] || [1, 1])[0] || 1;
  let n = 0;
  for (const p of pending) {
    if (p.char !== char || !p.market) continue;
    for (const s of p.market.sells) if (s.item === id && (!s.bag || s.bag === bag)) n += (s.stack ? size : 1) * s.count;
  }
  return n;
}

/** Put one bag item on the auction house: single or stack, the price, how many, the fee. */
function SellPanel({ c, s, m, free, done }: { c: Card; s: Stack; m: Market; free: number; done: (msg: string) => void }) {
  const [size, ok] = m.items[String(s.id)] || [1, 1];
  const stacks = size > 1 ? Math.floor(s.count / size) : 0;
  const [stack, setStack] = useState<0 | 1>(0);
  const usualOf = (k: number) => m.sold.find(([i, st2]) => i === s.id && st2 === k)?.[2] || m.on.find(([i, st2]) => i === s.id && st2 === k)?.[2] || 0;
  const [price, setPrice] = useState(String(usualOf(0) || ''));
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setPrice(String(usualOf(stack) || '')); setN(1); }, [stack]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = s.name || nameIn(m, s.id);
  if (s.bag === 'XITrove') return <T style={[st.small, st.panel]}>Items in XITrove can't be listed from here: take them out in the game first.</T>;
  if (!ok) return <T style={[st.small, st.panel]}>{name} can't go on the auction house.</T>;
  const p = priceOf(price);
  const fee = p ? listingFee(p, stack, m.fees) : 0;
  const max = Math.min(12, stack ? stacks : s.count);
  const sell = async () => {
    setBusy(true);
    setErr('');
    const e = await send(c, { buys: [], sells: [{ item: s.id, stack, price: p, count: n, bag: s.bag, name }] });
    setBusy(false);
    if (e) setErr(e);
    else done(`Order sent: ${n} × ${name}${stack ? ' (stack)' : ''} listed for ${gilText(p)} each at your next PLAY.`);
  };
  return (
    <View style={st.panel}>
      {stacks ? (
        <Seg items={[{ id: '0', label: 'Single' }, { id: '1', label: `Stack of ${size}` }]} value={String(stack) as '0' | '1'}
          onChange={(v) => setStack(v === '1' ? 1 : 0)} style={{ marginBottom: 8 }} />
      ) : null}
      <View style={st.panelRow}>
        <T style={st.label}>Price (each)</T>
        <Field boxStyle={{ width: 130 }} value={price} onChangeText={setPrice} keyboardType="number-pad" accessibilityLabel="Price" />
      </View>
      {max > 1 ? <View style={st.panelRow}><T style={st.label}>How many</T><Stepper value={Math.min(n, max)} max={max} onChange={setN} /></View> : null}
      <T style={[st.small, fee * n > free && { color: BAD }]}>
        {p ? `Listing fee ${gilText(fee)}${n > 1 ? ` each (${gilText(fee * n)})` : ''}. You have ${gilText(free)}.` : 'Type a price.'}
        {usualOf(stack) ? `  Usually ${gilText(usualOf(stack))}.` : ''}
      </T>
      {stack ? <T style={st.small}>A stack must be a full stack in one slot, as in the game.</T> : null}
      {err ? <T style={[st.small, { color: BAD }]}>{err}</T> : null}
      <View style={{ alignItems: 'flex-start', marginTop: 6 }}>
        <Btn small primary label={busy ? 'Sending…' : 'Sell'} disabled={busy || !p || !max || fee * n > free} onPress={sell} />
      </View>
    </View>
  );
}

export default function MarketScreen({ side, cards, market, pending, paired, reload }: {
  side: Side; cards: Card[] | null; market: Market | null; pending: Pending[]; paired: boolean; reload: () => void;
}) {
  const [pick, setPick] = useState(0);
  const [text, setText] = useState('');
  const [bag, setBag] = useState('All');
  const [view, setView] = useState<AhView>('browse');
  const [ahText, setAhText] = useState('');
  const [open, setOpen] = useState('');
  const [note, setNote] = useState('');
  const [base, setBase] = useState(LINKS.website);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  useEffect(() => { setOpen(''); }, [side, view, pick]);
  const c = cards && cards.length ? cards[Math.min(pick, cards.length - 1)] : null;
  const stacks = useMemo(() => (c ? stacksOf(c) : []), [c]);
  const bags = useMemo(() => ['All', ...Array.from(new Set(stacks.map((s) => s.bag)))], [stacks]);
  const shown = useMemo(() => filterStacks(stacks, text, bags.includes(bag) ? bag : 'All'), [stacks, text, bag, bags]);
  const rows = useMemo(() => ahRows(market, ahText).slice(0, 200), [market, ahText]);
  const hardcore = !!c?.hardcore && [1, 2, 3].includes(c.hardcore.mode);
  const free = c ? gilFree(c, pending, market?.fees) : 0;
  const waiting = pending.filter((p) => c && p.char === c.name && p.market);
  const done = (msg: string) => { setOpen(''); setNote(msg); reload(); };

  if (!paired) return <ScrollView contentContainerStyle={st.wrap}><PairBox onPaired={reload} /></ScrollView>;
  const noteBox = note ? (
    <Pressable onPress={() => setNote('')} accessibilityRole="button" accessibilityLabel="Close note" style={st.noteBox}>
      <T style={st.noteText}>{note}</T>
    </Pressable>
  ) : null;
  return (
    <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
      {cards && cards.length > 1 ? (
        <Seg items={cards.map((k, i) => ({ id: String(i), label: k.name }))} value={String(pick)}
          onChange={(v) => setPick(Number(v))} style={{ marginBottom: 10 }} />
      ) : null}
      {noteBox}
      {!c ? <T style={st.warn}>Pair the app and sync your characters in the launcher to see your bags.</T> : side === 'bags' ? (
        <Win title={`${c.name}'s bags`} right={<T style={st.count}>{shown.length} of {stacks.length}</T>}>
          <View style={st.search}>
            <Icon name="search" size={18} color={C.dim} />
            <Field boxStyle={{ flex: 1 }} value={text} onChangeText={setText} placeholder="Find an item" autoCapitalize="none" />
          </View>
          {bags.length > 2 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
              {bags.map((b) => (
                <Pressable key={b} onPress={() => setBag(b)} accessibilityRole="button" accessibilityLabel={`Show ${b}`}
                  style={[st.chip, b === bag && st.chipOn]}>
                  <T style={[st.chipText, b === bag && { color: C.chipOnText }]}>{b}</T>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {market && !hardcore && shown.length ? <T style={st.small}>Tap an item to sell it on the auction house.</T> : null}
          {shown.map((s0, i) => {
            const key = `${s0.bag}-${s0.id}-${i}`;
            const held = queuedOf(pending, c.name, s0.bag, s0.id, market);
            const s = held ? { ...s0, count: Math.max(0, s0.count - held) } : s0;
            const can = !!market && !hardcore && s.count > 0;
            return (
              <View key={key}>
                <Pressable disabled={!can} onPress={() => setOpen(open === key ? '' : key)} accessibilityRole="button"
                  accessibilityLabel={`${s.name || itemName(s.id)}, ${s.count}`} style={st.row}>
                  <ItemIcon id={s.id} base={base} size={28} />
                  <T style={st.item} numberOfLines={1}>{s.name || itemName(s.id)}</T>
                  {bags.length > 2 && bag === 'All' ? <T style={st.where} numberOfLines={1}>{s.bag}</T> : null}
                  <T style={st.qty}>×{s.count}</T>
                </Pressable>
                {open === key && market ? <SellPanel c={c} s={s} m={market} free={free} done={done} /> : null}
              </View>
            );
          })}
          {!shown.length ? <T style={st.none}>{stacks.length ? 'Nothing matches.' : 'Nothing at the last sync.'}</T> : null}
          {!(c as any).bags ? <T style={st.note}>Update the launcher to see every bag here (this one only sends the bags you carry).</T> : null}
        </Win>
      ) : hardcore ? (
        <Win title="Auction House"><T style={st.p}>{c.name} plays hardcore: there is no auction house for Iron, Steel or Silver characters.</T></Win>
      ) : !market ? (
        <Win title="Auction House">
          <T style={st.p}>Your launcher hasn't sent the auction house yet. Update the launcher, then press SYNC (or PLAY) and come back.</T>
          <View style={{ alignItems: 'flex-start', marginTop: 8 }}><Btn small label="Refresh" onPress={reload} /></View>
        </Win>
      ) : (
        <>
          <Seg items={AH_VIEWS} value={view} onChange={setView} style={{ marginBottom: 10 }} />
          <Win title="Auction House" right={<T style={st.count}>{gilText(free)}</T>}>
            <T style={st.small}>As of {ago(market.at)}. Orders go home at your next PLAY, with the game's rules.</T>
            {waiting.length ? (
              <View style={st.waitBox}>
                <T style={st.sub}>Waiting for PLAY</T>
                {waiting.flatMap((p) => [
                  ...p.market!.buys.map((b, i) => <T key={`${p.id}b${i}`} style={st.line}>• Buy {b.count} × {b.name || nameIn(market, b.item)}{b.stack ? ' (stack)' : ''}, up to {gilText(b.price)}</T>),
                  ...p.market!.sells.map((s, i) => <T key={`${p.id}s${i}`} style={st.line}>• Sell {s.count} × {s.name || nameIn(market, s.item)}{s.stack ? ' (stack)' : ''} for {gilText(s.price)}</T>),
                ])}
              </View>
            ) : null}
            {view === 'browse' ? (
              <>
                <View style={st.search}>
                  <Icon name="search" size={18} color={C.dim} />
                  <Field boxStyle={{ flex: 1 }} value={ahText} onChangeText={setAhText} placeholder="Find an item for sale" autoCapitalize="none" />
                </View>
                {rows.map((r) => {
                  const key = `${r.id}:${r.stack}`;
                  return (
                    <View key={key}>
                      <Pressable onPress={() => setOpen(open === key ? '' : key)} accessibilityRole="button"
                        accessibilityLabel={`${r.name}${r.stack ? ' stack' : ''}, from ${r.price} gil`} style={st.row}>
                        <ItemIcon id={r.id} base={base} size={28} />
                        <View style={{ flex: 1 }}>
                          <T style={st.item} numberOfLines={1}>{r.name}{r.stack ? <T style={st.tag}>  stack</T> : null}</T>
                          <T style={st.sub2}>{r.count} for sale{r.usual ? ` · usually ${gilText(r.usual)}` : ''}</T>
                        </View>
                        <T style={st.price}>{gilText(r.price)}</T>
                      </Pressable>
                      {open === key ? <BuyPanel c={c} row={r} free={free} done={done} /> : null}
                    </View>
                  );
                })}
                {!rows.length ? <T style={st.none}>{market.on.length ? 'Nothing matches.' : 'Nothing is for sale right now.'}</T> : null}
              </>
            ) : view === 'selling' ? (
              <>
                <T style={st.sub}>On the auction house</T>
                {market.mine.filter((r) => r[0] === c.name).map(([, id, stack, price, when], i) => (
                  <View key={`m${i}`} style={st.row}>
                    <ItemIcon id={id} base={base} size={28} />
                    <T style={st.item} numberOfLines={1}>{nameIn(market, id)}{stack ? ' (stack)' : ''}</T>
                    <T style={st.where}>{ago(when)}</T>
                    <T style={st.price}>{gilText(price)}</T>
                  </View>
                ))}
                {!market.mine.some((r) => r[0] === c.name) ? <T style={st.none}>Nothing listed. Sell from My bags.</T> : null}
                <T style={[st.sub, { marginTop: 12 }]}>Sold</T>
                {market.sales.filter((r) => r[0] === c.name).map(([, id, stack, price, when], i) => (
                  <View key={`s${i}`} style={st.row}>
                    <ItemIcon id={id} base={base} size={28} />
                    <T style={st.item} numberOfLines={1}>{nameIn(market, id)}{stack ? ' (stack)' : ''}</T>
                    <T style={st.where}>{ago(when)}</T>
                    <T style={[st.price, { color: GOOD }]}>+{gilText(price)}</T>
                  </View>
                ))}
                {!market.sales.some((r) => r[0] === c.name) ? <T style={st.none}>No sales yet. The gil of a sale waits in your delivery box.</T> : null}
              </>
            ) : (
              <>
                {market.news.filter((r) => r[1] === c.name).slice().reverse().map(([when, , line], i) => (
                  <T key={i} style={st.line}>• {line} <T style={st.where}>{ago(when)}</T></T>
                ))}
                {!market.news.some((r) => r[1] === c.name) ? <T style={st.none}>Nothing yet: what your orders did shows here after PLAY.</T> : null}
              </>
            )}
            <View style={{ alignItems: 'flex-start', marginTop: 10 }}><Btn small label="Refresh" onPress={reload} /></View>
          </Win>
        </>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  warn: { color: C.onWall, textShadowColor: C.onWallShadow, textShadowRadius: 3, textAlign: 'center', marginTop: 20 },
  count: { fontSize: 12, color: C.dim },
  search: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  chip: { backgroundColor: C.chipBg, borderRadius: 14, borderWidth: 1, borderColor: C.chipEdge, paddingHorizontal: 12, minHeight: 32, justifyContent: 'center' },
  chipOn: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  chipText: { fontFamily: F.semi, fontSize: 13, color: C.chipText },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, minHeight: 44, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  item: { flex: 1, fontSize: 14.5 },
  tag: { fontSize: 11.5, color: C.accent, fontFamily: F.semi },
  sub2: { fontSize: 12, color: C.dim },
  where: { fontSize: 11.5, color: C.dim, maxWidth: 90 },
  qty: { fontFamily: F.semi, fontSize: 14, minWidth: 36, textAlign: 'right' },
  price: { fontFamily: F.semi, fontSize: 14, textAlign: 'right' },
  none: { color: C.dim, padding: 6 },
  note: { fontSize: 12.5, color: C.dim, marginTop: 8 },
  p: { fontSize: 14.5, lineHeight: 21 },
  small: { fontSize: 12.5, color: C.dim, marginVertical: 3 },
  sub: { fontFamily: F.bold, fontSize: 14, color: C.accent, marginVertical: 4 },
  line: { fontSize: 13.5, lineHeight: 19 },
  panel: { padding: 10, marginVertical: 4, borderRadius: 4, borderWidth: 1, borderColor: C.chipEdge, backgroundColor: C.chipBg },
  panelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  label: { fontFamily: F.semi, fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNum: { fontFamily: F.bold, fontSize: 16, minWidth: 24, textAlign: 'center' },
  waitBox: { marginVertical: 6, padding: 8, borderRadius: 4, borderWidth: 1, borderColor: C.chipEdge },
  noteBox: { padding: 10, marginBottom: 10, borderRadius: 4, backgroundColor: C.chipOn, borderWidth: 1, borderColor: C.chipOnEdge },
  noteText: { color: C.chipOnText, fontSize: 13.5 },
});
