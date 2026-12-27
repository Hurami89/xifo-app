// MARKET (2.0, 2026-12-09, Hurami): one place for what your character owns and the Auction House.
//   My bags: every bag at the last sync (inventory, Mog Safe, Storage, Locker, Satchel, Sack, Case, the wardrobes) and
//            XITrove when it is on, in one list with search and a bag filter. A launcher from before 2.0 only sends the
//            bags you carry for crafting; then that is what shows. Tap an item to put it on the auction house.
//   Auction House: what is for sale in your world at the last sync (lowest price, how many, the usual price), your own
//            listings and sales, and what your orders did. Buying and selling go home like a catch or a craft: the
//            launcher takes them in at PLAY with the game's own rules (fees, no NoAuction items, never what is worn, no
//            auction house for Iron, Steel or Silver) and the result shows here and in Since you were away.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { Btn, C, F, Field, Icon, Seg, T, Win } from './ui';
import { Card, ERA_JOBS, Market, MarketOrders, Pending, newId, sendReport, siteUrl } from './armory';
import { itemName } from './crafting/engine';
import { ItemIcon, PairBox } from './MeScreen';
import { LINKS } from './store';

export type Side = 'bags' | 'ah';
export const SIDES: { id: Side; label: string }[] = [{ id: 'bags', label: 'My bags' }, { id: 'ah', label: 'Auction House' }];
type AhView = 'browse' | 'selling' | 'history';
const AH_VIEWS: { id: AhView; label: string }[] = [{ id: 'browse', label: 'For sale' }, { id: 'selling', label: 'My listings' }, { id: 'history', label: 'History' }];
const FEES = { AH_BASE_FEE_SINGLE: 1, AH_BASE_FEE_STACKS: 4, AH_TAX_RATE_SINGLE: 1.0, AH_TAX_RATE_STACKS: 0.5, AH_MAX_FEE: 10000 };

/** One stack: item, how many, which bag it is in (the launcher's name for it). */
export type Stack = { id: number; name?: string; count: number; bag: string; worn?: boolean; full?: number };

/** Every stack of a character, newest launcher (card.bags) first, else the crafting bags (card.craft.bags). */
export function stacksOf(c: Card): Stack[] {
  const all = (c as any).bags as { bag: string; items: [number, number, string?, number?][] }[] | undefined;
  if (Array.isArray(all)) {
    return all.flatMap((b) => (b.items || []).map(([id, count, name, worn]) => ({ id, count, name, bag: b.bag, worn: !!worn })));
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

export type AhRow = { id: number; stack: number; name: string; price: number; count: number; usual: number; level: number; jobs: number };

/** (2026-12-11, Dragus: "menus like the in game ah") the game's own auction house menu: a group, then its categories
 *  (the numbers are the game's category ids, item_basic.aH). A group with one category has no second row. */
// (2026-12-14, Minx: rows cut off in the browser) a mouse can't swipe a sideways row: on the web the chips wrap instead
const WEB = Platform.OS === 'web';
const WRAP = WEB ? { flexDirection: 'row' as const, flexWrap: 'wrap' as const } : {};

export const AH_MENU: { label: string; cats: [number, string][] }[] = [
  { label: 'Weapons', cats: [[1, 'Hand-to-Hand'], [2, 'Daggers'], [3, 'Swords'], [4, 'Great Swords'], [5, 'Axes'], [6, 'Great Axes'],
    [7, 'Scythes'], [8, 'Polearms'], [9, 'Katana'], [10, 'Great Katana'], [11, 'Clubs'], [12, 'Staves'], [13, 'Ranged'],
    [14, 'Instruments'], [15, 'Ammunition'], [47, 'Fishing Gear'], [48, 'Pet Items'], [62, 'Grips']] },
  { label: 'Armor', cats: [[16, 'Shields'], [17, 'Head'], [18, 'Body'], [19, 'Hands'], [20, 'Legs'], [21, 'Feet'], [22, 'Neck'],
    [23, 'Waist'], [24, 'Earrings'], [25, 'Rings'], [26, 'Back']] },
  { label: 'Scrolls', cats: [[28, 'White Magic'], [29, 'Black Magic'], [30, 'Summoning'], [31, 'Ninjutsu'], [32, 'Songs'], [60, 'Dice']] },
  { label: 'Medicines', cats: [[33, 'Medicines']] },
  { label: 'Furnishings', cats: [[34, 'Furnishings']] },
  { label: 'Materials', cats: [[38, 'Smithing'], [39, 'Goldsmithing'], [40, 'Clothcraft'], [41, 'Leathercraft'], [42, 'Bonecraft'],
    [43, 'Woodworking'], [44, 'Alchemy'], [63, 'Alchemy 2']] },
  { label: 'Food', cats: [[51, 'Fish'], [52, 'Meat & Eggs'], [53, 'Seafood'], [54, 'Vegetables'], [55, 'Soups'], [56, 'Breads & Rice'],
    [57, 'Sweets'], [58, 'Drinks'], [59, 'Ingredients']] },
  { label: 'Crystals', cats: [[35, 'Crystals']] },
  { label: 'Others', cats: [[36, 'Cards'], [37, 'Cursed Items'], [46, 'Misc.'], [49, 'Ninja Tools'], [50, 'Beast-made'], [61, 'Automaton'],
    [64, 'Misc. 2'], [65, 'Misc. 3']] },
];

/** The categories a menu choice stands for: group -1 = everything (null), cat 0 = the whole group. */
export function menuCats(group: number, cat: number): number[] | null {
  const g = AH_MENU[group];
  if (!g) return null;
  return cat && g.cats.some(([id]) => id === cat) ? [cat] : g.cats.map(([id]) => id);
}

/** "Lv.50 WAR PLD", "Lv.7 All jobs", or '' for what has no level (materials, food). */
export function gearLine(level: number, jobs: number): string {
  if (!level) return '';
  const all = (1 << ERA_JOBS.length) - 1;
  const who = (jobs & all) === all ? 'All jobs' : ERA_JOBS.filter((_j, i) => jobs & (1 << i)).join(' ');
  return `Lv.${level}${who ? ` ${who}` : ''}`;
}

// The launcher sends names such as "Ochiudos Kote" without the catalog apostrophe.
const marketName = (name: string) => name.toLowerCase().replace(/['’]/g, '');

// Match the launcher's immutable snapshot. Normalize names and join sale prices once,
// then sort only when the category changes. Searching preserves the visible order.
function auctionIndex(m: Market | null | undefined) {
  if (!m) return [];
  const usual = new Map(m.sold.map(([i, s, p]) => [`${i}:${s}`, p]));
  return m.on.map(([id, stack, price, count]) => {
    const name = nameIn(m, id);
    const [cat = 0, level = 0, jobs = 0] = m.info?.[String(id)] || [];
    const row: AhRow = { id, stack, name, price, count, level, jobs, usual: usual.get(`${id}:${stack}`) || 0 };
    return { row, cat, key: marketName(name) };
  });
}
function categoryRows(index: ReturnType<typeof auctionIndex>, cats: number[] | null) {
  const want = cats && new Set(cats);
  return index.filter(entry => !want || want.has(entry.cat)).sort(({row:a}, {row:b}) =>
    (want ? a.level - b.level : 0) || a.name.localeCompare(b.name) || a.stack - b.stack);
}
function searchRows(index: ReturnType<typeof auctionIndex>, text: string) {
  const q = marketName(text.trim());
  const kote = /^o\.?\s*kote$/.test(q);
  return index.filter(entry => !q || entry.key.includes(q) || (kote && entry.row.id === 13952)).map(entry => entry.row);
}
export function ahRows(m: Market | null | undefined, text: string, cats: number[] | null = null): AhRow[] {
  return searchRows(categoryRows(auctionIndex(m), m?.info ? cats : null), text);
}

/** Keep at most 200 item rows mounted, but let the player browse the full filtered snapshot. */
export function ahPage(matches: AhRow[], index: number) {
  const size = 200;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.max(0, Math.min(index, pages - 1));
  return { page, pages, rows: matches.slice(page * size, (page + 1) * size) };
}

/** The last sales of one line, newest first: [price, when]. */
export function salesOf(m: Market | null | undefined, id: number, stack: number): [number, number][] {
  return (m?.hist || []).filter((r) => r[0] === id && r[1] === stack).map((r) => [r[2], r[3]] as [number, number])
    .sort((a, b) => b[1] - a[1]).slice(0, 10);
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

function MarketSearch({ value, change, label }: { value: string; change: (text: string) => void; label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[st.search, focused && st.focused]}>
      <Icon name="search" size={19} color={focused ? C.link : C.dim} />
      <Field boxStyle={st.searchField} style={st.searchText} value={value} onChangeText={change}
        placeholder={label} accessibilityLabel={label} autoCapitalize="none"
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
    </View>
  );
}

function MarketChip({ label, accessibilityLabel, selected, onPress }: {
  label: string; accessibilityLabel?: string; selected: boolean; onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} accessibilityState={{ selected }}
      onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={({ pressed }) => [st.chip, selected && st.chipOn, pressed && st.chipPressed, focused && st.focused]}>
      <T style={[st.chipText, selected && st.chipTextOn]}>{label}</T>
    </Pressable>
  );
}

function MarketIcon({ id, base }: { id: number; base: string }) {
  return <View style={st.rowArt}><ItemIcon id={id} base={base} size={30} /></View>;
}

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
function BuyPanel({ c, row, free, done, m }: { c: Card; row: AhRow; free: number; done: (msg: string) => void; m?: Market | null }) {
  const sales = salesOf(m, row.id, row.stack);
  const stats = m?.stats?.[String(row.id)] || '';
  const gear = gearLine(row.level, row.jobs);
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
    else done(`Order sent for ${n} × ${row.name}${row.stack ? ' (stack)' : ''} at up to ${gilText(price)} each. It runs when your world starts.`);
  };
  return (
    <View style={st.panel}>
      {gear || stats ? (
        <View style={st.detail}>
          {gear ? <T style={st.label}>{gear}</T> : null}
          {stats ? <T style={st.line}>{stats}</T> : null}
        </View>
      ) : null}
      {sales.length ? (
        <View style={st.detail}>
          <T style={st.sub}>Last sales</T>
          {sales.map(([p, w], i) => <T key={i} style={st.line}>• {gilText(p)} <T style={st.where}>{w ? ago(w) : ''}</T></T>)}
        </View>
      ) : null}
      <View style={st.panelRow}><T style={st.label}>How many</T><Stepper value={n} max={Math.min(12, row.count)} onChange={setN} /></View>
      <View style={st.panelRow}>
        <T style={st.label}>Pay up to (each)</T>
        <Field boxStyle={{ width: 130 }} value={cap} onChangeText={setCap} keyboardType="number-pad" accessibilityLabel="Most to pay for each" />
      </View>
      <T style={[st.small, short && { color: C.err }]}>
        {price ? `At most ${gilText(total)}. You have ${gilText(free)}${short ? ': not enough.' : '.'}` : 'Type a price.'}
      </T>
      <T style={st.small}>The cheapest ones at your price or less are bought. If someone else buys them first, you pay nothing.</T>
      {err ? <T style={[st.small, { color: C.err }]}>{err}</T> : null}
      <View style={{ alignItems: 'flex-start', marginTop: 6 }}>
        <Btn small primary label={busy ? 'Sending…' : 'Buy'} disabled={busy || !price || short} onPress={buy} />
      </View>
    </View>
  );
}

/** A card has one row per slot. A sale addresses one bag and item, never all matching slots.
 *  Replay pending sales in the launcher's order (launcher_market.apply): each listing takes
 *  from the largest unworn slot left. Only then total by bag, keeping worn gear separate.
 *  Count full stacks per slot so two half stacks never qualify. XITrove sends one pooled row. */
export function availableStacks(c: Card, pending: Pending[], m: Market | null): Stack[] {
  const groups = new Map<string, { row: Stack; slots: number[] }>();
  const key = (bag: string, id: number, worn = false) => JSON.stringify([bag, id, worn]);
  const sizeOf = (id: number) => m?.items[String(id)]?.[0] || 1;
  for (const row of stacksOf(c)) {
    const k = key(row.bag, row.id, row.worn);
    const group = groups.get(k);
    if (group) group.slots.push(row.count);
    else groups.set(k, { row, slots: [row.count] });
  }
  for (const p of pending) {
    if (p.char !== c.name || !p.market) continue;
    for (const sale of p.market.sells) {
      const slots = groups.get(key(sale.bag || 'Inventory', sale.item))?.slots;
      if (!slots) continue;
      const need = sale.stack ? sizeOf(sale.item) : 1;
      for (let n = 0; n < sale.count; n++) {
        const largest = Math.max(...slots);
        if (largest < need) break;
        slots[slots.indexOf(largest)] -= need;
      }
    }
  }
  return Array.from(groups.values(), ({ row, slots }) => {
    const size = sizeOf(row.id);
    const count = slots.reduce((sum, n) => sum + n, 0);
    const full = size > 1 && !row.worn ? slots.reduce((sum, n) => sum + Math.floor(n / size), 0) : 0;
    return { ...row, count, full };
  });
}

/** Put one bag item on the auction house: single or stack, the price, how many, the fee. */
function SellPanel({ c, s, m, free, done }: { c: Card; s: Stack; m: Market; free: number; done: (msg: string) => void }) {
  const [size, ok] = m.items[String(s.id)] || [1, 1];
  const stacks = s.full || 0;
  const [mode, setStack] = useState<0 | 1>(0);
  const stack = stacks ? mode : 0;
  const usualOf = (k: number) => m.sold.find(([i, st2]) => i === s.id && st2 === k)?.[2] || m.on.find(([i, st2]) => i === s.id && st2 === k)?.[2] || 0;
  const [price, setPrice] = useState(String(usualOf(0) || ''));
  const [requested, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setPrice(String(usualOf(stack) || '')); setN(1); }, [stack]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = s.name || nameIn(m, s.id);
  // (2026-12-14, Hurami) XITrove items can be listed too: the launcher takes them out of the trove at PLAY (since 2026-12-13)
  if (!ok) return <T style={[st.small, st.panel]}>{name} can't go on the auction house.</T>;
  const p = priceOf(price);
  const fee = p ? listingFee(p, stack, m.fees) : 0;
  const max = Math.min(12, stack ? stacks : s.count);
  const n = Math.min(requested, max);
  const sell = async () => {
    setBusy(true);
    setErr('');
    const e = await send(c, { buys: [], sells: [{ item: s.id, stack, price: p, count: n, bag: s.bag, name }] });
    setBusy(false);
    if (e) setErr(e);
    else done(`Order sent for ${n} × ${name}${stack ? ' (stack)' : ''}. Listing for ${gilText(p)} each when your world starts.`);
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
      {max > 1 ? <View style={st.panelRow}><T style={st.label}>How many</T><Stepper value={n} max={max} onChange={setN} /></View> : null}
      <T style={[st.small, fee * n > free && { color: C.err }]}>
        {p ? `Listing fee ${gilText(fee)}${n > 1 ? ` each (${gilText(fee * n)})` : ''}. You have ${gilText(free)}.` : 'Type a price.'}
        {usualOf(stack) ? `  Usually ${gilText(usualOf(stack))}.` : ''}
      </T>
      {stack && s.bag !== 'XITrove' ? <T style={st.small}>A stack must be a full stack in one slot, as in the game.</T> : null}
      {s.bag === 'XITrove' ? <T style={st.small}>Taken out of your XITrove when your world starts.</T> : null}
      {err ? <T style={[st.small, { color: C.err }]}>{err}</T> : null}
      <View style={{ alignItems: 'flex-start', marginTop: 6 }}>
        <Btn small primary label={busy ? 'Sending…' : 'Sell'} disabled={busy || !p || !max || fee * n > free} onPress={sell} />
      </View>
    </View>
  );
}

/** (2026-12-14, Hurami: "XITrove in the app can sell to the auction house when browsing items") under an item on the
 *  For sale list: the same item in your bags and XITrove, with the Sell panel, so you can list yours beside theirs. */
function SellYours({ c, id, m, stacks, free, done }: { c: Card; id: number; m: Market; stacks: Stack[]; free: number; done: (msg: string) => void }) {
  const mine = stacks.filter((s) => s.id === id && !s.worn && s.count > 0);
  const [at, setAt] = useState(0);
  if (!mine.length) return null;
  const s = mine[Math.min(at, mine.length - 1)];
  return (
    <View style={{ marginTop: 6 }}>
      <T style={st.small}>Sell yours: you have {mine.map((x) => `${x.count} in ${x.bag}`).join(', ')}.</T>
      {mine.length > 1 ? (
        <Seg items={mine.map((x, i) => ({ id: String(i), label: x.bag }))} value={String(Math.min(at, mine.length - 1))}
          onChange={(v) => setAt(Number(v) || 0)} style={{ marginTop: 6 }} />
      ) : null}
      <SellPanel key={`${s.bag}-${s.id}`} c={c} s={s} m={m} free={free} done={done} />
    </View>
  );
}

export default function MarketScreen({ side, cards, market, pending, paired, reload, selectedName, select }: {
  side: Side; cards: Card[] | null; market: Market | null; pending: Pending[]; paired: boolean; reload: () => void;
  selectedName?: string; select: (name: string) => void;
}) {
  const pick = Math.max(0, cards?.findIndex(c => c.name === selectedName) ?? 0);
  const [text, setText] = useState('');
  const [bag, setBag] = useState('All');
  const [view, setView] = useState<AhView>('browse');
  const [ahText, setAhText] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const [group, setGroup] = useState(-1);      // (2026-12-11, Dragus) the game's auction house menu: -1 = everything
  const [cat, setCat] = useState(0);           // 0 = the whole group
  const [open, setOpen] = useState('');
  const [focusedRow, setFocusedRow] = useState('');
  const [note, setNote] = useState('');
  const [base, setBase] = useState(LINKS.website);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  useEffect(() => { setOpen(''); }, [side, view, selectedName]);
  useEffect(() => { setNote(''); setBag('All'); setPageIndex(0); }, [selectedName]);
  const c = cards && cards.length ? cards[Math.min(pick, cards.length - 1)] : null;
  const stacks = useMemo(() => (c ? availableStacks(c, pending, market) : []), [c, pending, market]);
  const bags = useMemo(() => ['All', ...Array.from(new Set(stacks.map((s) => s.bag)))], [stacks]);
  const shown = useMemo(() => filterStacks(stacks, text, bags.includes(bag) ? bag : 'All'), [stacks, text, bag, bags]);
  const index = useMemo(() => auctionIndex(market), [market]);
  const category = useMemo(() => categoryRows(index, market?.info ? menuCats(group, cat) : null), [index, market, group, cat]);
  const matches = useMemo(() => searchRows(category, ahText), [category, ahText]);
  const { page, pages, rows } = ahPage(matches, pageIndex);
  useEffect(() => { setPageIndex(0); setOpen(''); }, [ahText, group, cat]);
  const turnPage = (next: number) => {
    setPageIndex(next);
    setOpen('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const pager = pages > 1 ? (
    <View style={st.pager}>
      <Btn small label="Previous" disabled={page === 0} onPress={() => turnPage(page - 1)} />
      <T style={st.count}>Page {page + 1} of {pages}</T>
      <Btn small label="Next" disabled={page + 1 === pages} onPress={() => turnPage(page + 1)} />
    </View>
  ) : null;
  const hardcore = !!c?.hardcore && [1, 2, 3].includes(c.hardcore.mode);
  const free = c ? gilFree(c, pending, market?.fees) : 0;
  const waiting = pending.filter((p) => c && p.char === c.name && p.market);
  const done = (msg: string) => { setOpen(''); setNote(msg); reload(); };

  if (!paired) return <ScrollView contentContainerStyle={[st.wrap, st.pairWrap]}><PairBox onPaired={reload} /></ScrollView>;
  const noteBox = note ? (
    <Pressable onPress={() => setNote('')} accessibilityRole="button" accessibilityLabel="Close note" style={st.noteBox}>
      <T style={st.noteText}>{note}</T>
    </Pressable>
  ) : null;
  return (
    <ScrollView ref={scroll} contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
      {noteBox}
      {c ? (
        <Win title="" bodyStyle={st.account}>
          <View style={st.accountLine}>
            <View style={st.accountIcon}><Icon name="person" size={24} color={C.accent} /></View>
            <View style={st.accountIdentity}>
              <T style={st.accountName}>{c.name}</T>
              {c.world ? <T style={st.small}>{c.world}</T> : null}
            </View>
            {side === 'ah' && market && !hardcore ? (
              <View style={st.balance}>
                <T style={st.balanceLabel}>Available gil</T>
                <T style={st.balanceValue}>{gilText(free)}</T>
              </View>
            ) : null}
          </View>
          {cards && cards.length > 1 ? (
            <View style={st.characters} accessibilityRole="toolbar" accessibilityLabel="Market characters">
              {cards.map(k => <MarketChip key={k.name} label={k.name} selected={k.name === c.name} onPress={() => select(k.name)} />)}
            </View>
          ) : null}
        </Win>
      ) : null}
      {!c ? <Win title="No synced characters"><T style={st.p}>Pair the app and sync your characters in the launcher to see your bags.</T></Win> : side === 'bags' ? (
        <Win title="" bodyStyle={st.board}>
          <MarketSearch value={text} change={setText} label="Find an item" />
          {bags.length > 2 ? (
            <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false} contentContainerStyle={st.filters}>
              {bags.map((b) => (
                <MarketChip key={b} label={b} accessibilityLabel={`Show ${b}`} selected={b === bag} onPress={() => setBag(b)} />
              ))}
            </ScrollView>
          ) : null}
          <View style={st.listHeader}>
            <T style={st.heading} accessibilityRole="header">My bags</T>
            <T style={st.count}>{shown.length} of {stacks.length} items</T>
          </View>
          {market && !hardcore && shown.length ? <T style={st.guidance}>Tap an item to sell it on the auction house.</T> : null}
          <View style={st.ledger}>
            {shown.map((s) => {
              const key = s.bag + '-' + s.id + (s.worn ? '-worn' : '');
              const can = !!market && !hardcore && !s.worn && s.count > 0;
              const expanded = open === key && can;
              return (
                <View key={key}>
                  <Pressable disabled={!can} onPress={() => setOpen(open === key ? '' : key)} accessibilityRole="button"
                    accessibilityLabel={`${s.name || itemName(s.id)}, ${s.count}`} accessibilityState={{ disabled: !can, expanded: can ? expanded : undefined }}
                    onFocus={() => setFocusedRow(key)} onBlur={() => setFocusedRow('')}
                    style={({ pressed }) => [st.row, (pressed || expanded) && st.rowPressed, focusedRow === key && st.rowFocused]}>
                    <MarketIcon id={s.id} base={base} />
                    <View style={st.rowMain}>
                      <T style={st.item}>{s.name || itemName(s.id)}</T>
                      {(s.worn || (bags.length > 2 && bag === 'All')) && (
                        <View style={st.rowMeta}>
                          {s.worn ? <T style={st.tag}>Equipped</T> : null}
                          {bags.length > 2 && bag === 'All' ? <T style={st.where}>{s.bag}</T> : null}
                        </View>
                      )}
                    </View>
                    <T style={st.qty}>×{s.count}</T>
                  </Pressable>
                  {expanded && market ? <SellPanel c={c} s={s} m={market} free={free} done={done} /> : null}
                </View>
              );
            })}
            {!shown.length ? <T style={st.none}>{stacks.length ? 'Nothing matches.' : 'Nothing at the last sync.'}</T> : null}
          </View>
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
          <Win title="" bodyStyle={st.board}>
            <Seg items={AH_VIEWS} value={view} onChange={setView} style={st.ahTabs} />
            <T style={st.guidance}>As of {ago(market.at)}. Orders follow the game's rules when your world starts.</T>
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
                <MarketSearch value={ahText} change={setAhText} label="Find an item for sale" />
                {market.info ? (
                  <>
                    <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false} contentContainerStyle={st.filters}>
                      {[{ label: 'All' }, ...AH_MENU].map((g, i) => (
                        <MarketChip key={g.label} label={g.label} accessibilityLabel={`Show ${g.label}`} selected={group === i - 1}
                          onPress={() => { setGroup(i - 1); setCat(0); setOpen(''); }} />
                      ))}
                    </ScrollView>
                    {group >= 0 && AH_MENU[group].cats.length > 1 ? (
                      <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false} contentContainerStyle={st.filters}>
                        {[[0, 'All'] as [number, string], ...AH_MENU[group].cats].map(([id, label]) => (
                          <MarketChip key={id} label={label} accessibilityLabel={`Show ${label}`} selected={cat === id}
                            onPress={() => { setCat(id); setOpen(''); }} />
                        ))}
                      </ScrollView>
                    ) : null}
                  </>
                ) : <T style={st.small}>Update the launcher to browse by category, as on the game's auction house.</T>}
                <View style={st.listHeader}>
                  <T style={st.heading} accessibilityRole="header">Offers</T>
                  <T style={st.count}>{matches.length.toLocaleString('en-US')} found</T>
                </View>
                {pager}
                <View style={st.ledger}>
                  {rows.map((r) => {
                    const key = `${r.id}:${r.stack}`;
                    const expanded = open === key;
                    const gear = gearLine(r.level, r.jobs);
                    return (
                      <View key={key}>
                        <Pressable onPress={() => setOpen(open === key ? '' : key)} accessibilityRole="button"
                          accessibilityLabel={`${r.name}${r.stack ? ' stack' : ''}, from ${r.price} gil`} accessibilityState={{ expanded }}
                          onFocus={() => setFocusedRow(key)} onBlur={() => setFocusedRow('')}
                          style={({ pressed }) => [st.row, (pressed || expanded) && st.rowPressed, focusedRow === key && st.rowFocused]}>
                          <MarketIcon id={r.id} base={base} />
                          <View style={st.rowMain}>
                            <T style={st.item}>{r.name}{r.stack ? <T style={st.tag}> · Stack</T> : null}</T>
                            <T style={st.where}>{r.count} for sale{r.usual ? ` · usually ${gilText(r.usual)}` : ''}</T>
                            {gear ? <T style={st.where}>{gear}</T> : null}
                          </View>
                          <T style={st.price}>{gilText(r.price)}</T>
                        </Pressable>
                        {expanded ? <BuyPanel c={c} row={r} free={free} done={done} m={market} /> : null}
                        {expanded && market && !hardcore ? <SellYours c={c} id={r.id} m={market} stacks={stacks} free={free} done={done} /> : null}
                      </View>
                    );
                  })}
                  {!rows.length ? <T style={st.none}>{market.on.length ? 'Nothing matches.' : 'Nothing is for sale right now.'}</T> : null}
                </View>
                {pager}
              </>
            ) : view === 'selling' ? (
              <>
                <View style={st.listHeader}><T style={st.heading} accessibilityRole="header">On the auction house</T></View>
                <View style={st.ledger}>
                  {market.mine.filter((r) => r[0] === c.name).map(([, id, stack, price, when], i) => (
                    <View key={`m${i}`} style={st.row}>
                      <MarketIcon id={id} base={base} />
                      <View style={st.rowMain}>
                        <T style={st.item}>{nameIn(market, id)}{stack ? ' (stack)' : ''}</T>
                        <T style={st.where}>{ago(when)}</T>
                      </View>
                      <T style={st.price}>{gilText(price)}</T>
                    </View>
                  ))}
                  {!market.mine.some((r) => r[0] === c.name) ? <T style={st.none}>Nothing listed. Sell from My bags.</T> : null}
                </View>
                <View style={st.listHeader}><T style={st.heading} accessibilityRole="header">Sold</T></View>
                <View style={st.ledger}>
                  {market.sales.filter((r) => r[0] === c.name).map(([, id, stack, price, when], i) => (
                    <View key={`s${i}`} style={st.row}>
                      <MarketIcon id={id} base={base} />
                      <View style={st.rowMain}>
                        <T style={st.item}>{nameIn(market, id)}{stack ? ' (stack)' : ''}</T>
                        <T style={st.where}>{ago(when)}</T>
                      </View>
                      <T style={[st.price, { color: C.enter }]}>+{gilText(price)}</T>
                    </View>
                  ))}
                  {!market.sales.some((r) => r[0] === c.name) ? <T style={st.none}>No sales yet. The gil of a sale waits in your delivery box.</T> : null}
                </View>
              </>
            ) : (
              <View style={st.ledger}>
                {market.news.filter((r) => r[1] === c.name).slice().reverse().map(([when, , line], i) => (
                  <View key={i} style={st.historyRow}>
                    <T style={st.line}>{line}</T>
                    <T style={st.where}>{ago(when)}</T>
                  </View>
                ))}
                {!market.news.some((r) => r[1] === c.name) ? <T style={st.none}>Nothing yet: what your orders did shows here after PLAY.</T> : null}
              </View>
            )}
            <View style={{ alignItems: 'flex-start', marginTop: 10 }}><Btn small label="Refresh" onPress={reload} /></View>
          </Win>
        </>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 1040, alignSelf: 'center', padding: 14, paddingBottom: 28, gap: 12 },
  pairWrap: { maxWidth: 620, paddingTop: 22 },
  account: { padding: 13, gap: 10 },
  accountLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 8 },
  accountIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.paneEdge, borderRadius: 9, backgroundColor: C.paneBg },
  accountIdentity: { flexGrow: 1, flexShrink: 1, flexBasis: 112, minWidth: 0 },
  accountName: { fontFamily: C.titleFont, color: C.ink, fontSize: 20 },
  balance: { alignItems: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: C.gilEdge, backgroundColor: C.gilBg },
  balanceLabel: { fontSize: 12, color: C.gilText },
  balanceValue: { fontSize: 15, fontFamily: F.bold, color: C.gilText, fontVariant: ['tabular-nums'] },
  characters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, borderTopWidth: 1, borderTopColor: C.rowLine, paddingTop: 9 },
  board: { padding: 12, gap: 8 },
  ahTabs: { borderBottomWidth: 1, borderBottomColor: C.rowLine, paddingBottom: 3 },
  count: { fontSize: 13, color: C.dim, fontVariant: ['tabular-nums'] },
  pager: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 11, minHeight: 46, borderRadius: 9, borderWidth: 1, borderColor: C.fieldEdge, backgroundColor: C.fieldBg },
  searchField: { flex: 1, minWidth: 0, backgroundColor: 'transparent', borderWidth: 0 },
  searchText: { minHeight: 44, paddingVertical: 9, color: C.ink },
  focused: { borderColor: C.link },
  filters: { ...WRAP, gap: 6 },
  chip: { backgroundColor: C.chipBg, borderRadius: 8, borderWidth: 1, borderColor: C.chipEdge,
    minHeight: 38, maxWidth: '100%', paddingVertical: 6, paddingHorizontal: 11, justifyContent: 'center' },
  chipOn: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  chipPressed: { opacity: 0.8 },
  chipText: { fontFamily: F.semi, fontSize: 14, color: C.chipText },
  chipTextOn: { color: C.chipOnText },
  listHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 3, paddingHorizontal: 3 },
  heading: { fontFamily: C.titleFont, fontSize: 17, color: C.accent },
  ledger: { overflow: 'hidden', borderRadius: 9, borderWidth: 1, borderColor: C.paneEdge, backgroundColor: C.paneBg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingLeft: 7, paddingRight: 10, minHeight: 58,
    borderLeftWidth: 3, borderLeftColor: 'transparent', borderBottomWidth: 1, borderBottomColor: C.rowLine },
  rowPressed: { borderLeftColor: C.accent, backgroundColor: C.rowPressed },
  rowFocused: { borderLeftColor: C.link },
  rowArt: { width: 41, height: 41, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.rowLine, borderRadius: 7, backgroundColor: C.boxBg },
  rowMain: { flex: 1, minWidth: 0, gap: 3 },
  item: { fontSize: 15, fontFamily: F.semi, color: C.ink },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 7, rowGap: 2 },
  tag: { fontSize: 12.5, color: C.accent, fontFamily: F.semi },
  where: { fontSize: 12.5, color: C.dim },
  qty: { fontFamily: F.bold, fontSize: 15, minWidth: 30, maxWidth: '42%', textAlign: 'right', color: C.accent, fontVariant: ['tabular-nums'] },
  price: { fontFamily: F.bold, fontSize: 15, maxWidth: '42%', textAlign: 'right', color: C.accent, fontVariant: ['tabular-nums'] },
  none: { color: C.dim, padding: 12 },
  guidance: { fontSize: 13, color: C.dim, paddingHorizontal: 3 },
  historyRow: { padding: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  note: { fontSize: 12.5, color: C.dim, marginTop: 8 },
  p: { fontSize: 14.5, lineHeight: 21 },
  small: { fontSize: 12.5, color: C.dim, marginVertical: 3 },
  sub: { fontFamily: F.bold, fontSize: 14, color: C.accent, marginVertical: 4 },
  line: { fontSize: 13.5, lineHeight: 19 },
  panel: { padding: 12, margin: 8, borderRadius: 8, borderWidth: 1, borderColor: C.chipEdge, backgroundColor: C.chipBg },
  panelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  label: { fontFamily: F.semi, fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNum: { fontFamily: F.bold, fontSize: 16, minWidth: 24, textAlign: 'center' },
  detail: { marginBottom: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  waitBox: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: C.chipEdge, backgroundColor: C.paneBg },
  noteBox: { padding: 10, borderRadius: 8, backgroundColor: C.chipOn, borderWidth: 1, borderColor: C.chipOnEdge },
  noteText: { color: C.chipOnText, fontSize: 13.5 },
});
