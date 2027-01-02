// CRAFTING (Play tab): Craftzilla, a crafting simulator joined to your character (2026-12-03, the user: "like fishing
// except you can craft things using items in your inventory ... buy more from the auction house / guild shops in app ...
// auto craft ... auto rebuy ... each craft should take 30 seconds, use only available in-game recipes ... skill gain
// match in game"). Pick one of your characters and a real recipe; Biscuit works the crystal for 30 seconds and the
// server's own rules decide the result (src/crafting/engine.ts). Materials come from the character's carried bags and
// from the shelf here (things bought or kept in the app). Results, materials used, skill-ups and gil spent are sent to
// xiforever.com and arrive with the character when the launcher starts the world.
// With Auto on it keeps crafting; while the app is closed that time is crafted when it opens again (at most
// E.CATCHUP_HOURS, until the materials or the gil run out).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Btn, C, F, Field, Icon, Pane, Strip, T, Win } from './ui';
import { faceOf } from './faces';
import { Card, cachedMe, CraftPart, me, newId, Pending, Report, sendReport, siteUrl, spentElsewhere } from './armory';
import ToolGear from './ToolGearPanel';
import { Bonus, NO_BONUS } from './toolgear';
import { ItemIcon, PairBox } from './MeScreen';
import { getJSON, LINKS, setJSON } from './store';
import * as E from './crafting/engine';
import { capLine, RANKS } from './guildRank';
import Scene, { Burst, Phase } from './crafting/Scene';
import { sfx } from './sfx';

const WHY: Record<string, string> = { content: "that content is switched off in your world", key: 'it needs a guild key item you do not have',
  skill: 'it is more than 15 levels above your skill', rare: 'you already have that Rare item', materials: 'the materials ran out',
  gil: 'the gil ran out', cap: 'this recipe gives no more skill-ups (Stop at skill cap is on)' };

// left (2026-12-12, Minx, FalconX51: "craft 12, then stop"): how many crafts Auto still has to do, this one included;
// not set = until the materials or the gil run out
type Run = { at: number; recipe: number; auto: boolean; left?: number };
type Save = {
  bench: E.Bench;
  outbox: Report | null;                 // a report being sent (kept until xiforever.com has it)
  recipe: number | null; tab: number;
  run: Run | null;                       // the craft on the bench: when it began (for the catch-up) and whether Auto is on
  rebuy: boolean; keep: boolean;
  stopCap?: boolean;                     // (2026-12-06, Quaiton) auto-craft stops once the recipe gives no more skill-ups
  times?: number;                        // (2026-12-12) Auto-craft makes this many and stops (0 or not set: no limit)
  sellTo?: E.SellTo | null;              // (2026-12-06, notsensible) sell each result right away (NPC or auction house)
  sellAll?: boolean;                     // (2026-12-22) with the auction house, sell +1 results too (off: they are kept)
  total: number; hq: number; breaks: number;
};
const fresh = (): Save => ({ bench: E.freshBench(), outbox: null, recipe: null, tab: 0, run: null, rebuy: false, keep: false, total: 0, hq: 0, breaks: 0 });
type Line = { id: number; text: string; kind?: 'good' | 'bad' | 'skill' | 'info' };

const partOf = (b: E.Bench): CraftPart => ({
  n: b.n, gil: b.gil,
  made: Object.entries(b.made).map(([id, n]) => ({ item: Number(id), count: n })),
  used: Object.entries(b.used).map(([id, n]) => ({ item: Number(id), count: n })),
  skills: Object.fromEntries(b.skill.map((v, i) => [E.CRAFTS[i], v]).filter(([, v]) => v !== 0)),
  earned: b.earned || 0,
  sold: Object.entries(b.sold || {}).map(([id, n]) => ({ item: Number(id), count: n })),
});
const hasWork = (b: E.Bench) => b.n > 0 || b.gil > 0 || (b.earned || 0) > 0 || Object.keys(b.made).length > 0 || Object.keys(b.used).length > 0 || b.skill.some((v) => v !== 0);

// An item on the shelf stays there. Only acknowledged reports are in the world's queue.
export function craftDelivery(pending: Pending[], retry: Report | null, bench: E.Bench) {
  const queued = pending.filter((p) => p.craft);
  const count = queued.reduce((n, p) => n + (p.craft?.made || []).reduce((m, c) => m + c.count, 0), 0);
  const unsent = !!retry || hasWork(bench);
  const lines: string[] = [];
  if (unsent) lines.push('Some changes still need to sync. Use Send now when connected.');
  if (queued.length) {
    lines.push('Queued crafting and gil changes apply when your world starts. Logging out alone does not import them.');
    if (count) lines.push(`Check XITrove if enabled, Mog House storage and the delivery box for ${count} item${count === 1 ? '' : 's'}.`);
    lines.push('If the world is running, have everyone log out. Press STOP in the launcher, wait for shutdown, then press PLAY.');
  }
  return { unsent, message: lines.join(' ') };
}

// Name searches always span all skill levels, within the character's available content.
// (2026-12-22) The Sell results button: off, to an NPC (+1 kept), auction house (+1 kept), auction house (everything).
// +1 results are kept unless the player picks "everything", so a lucky synth is never sold by accident.
export function nextSell(to: E.SellTo | null | undefined, all: boolean, ah: boolean): [E.SellTo | null, boolean] {
  if (!to) return ['npc', false];
  if (to === 'npc') return ah ? ['ah', false] : [null, false];
  return all || !ah ? [null, false] : ['ah', true];
}
export const sellLabel = (to: E.SellTo | null | undefined, all: boolean) =>
  to === 'npc' ? 'to an NPC, +1 kept' : to === 'ah' ? (all ? 'auction house, everything' : 'auction house, +1 kept') : 'off';

export function recipePage(craft: number, tags: number[], mine: number, all: boolean, desynth: boolean, find: string, index: number) {
  const size = 30;
  const text = find.trim().toLowerCase();
  const list = (desynth ? E.DESYNTHS : E.RECIPES).filter((r) => r.craft === craft && tags.includes(r.tag)
    && (text ? r.name.toLowerCase().includes(text) : all || (r.level >= mine - 5 && r.level <= mine + 15)));
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.max(0, Math.min(index, pages - 1));
  const start = page * size;
  const end = Math.min(total, start + size);
  return { rows: list.slice(start, end), total, page, pages, first: total ? start + 1 : 0, end };
}

// The engine multiplies raw chances. Two impossible subcrafts can even make the product positive.
export function displayOdds(r: E.Recipe, skills: E.Skills, world: E.World) {
  const odds = E.odds(r, skills, world);
  if (!r.desynth && r.skills.some(([c, level]) =>
    E.successRate(E.difficulty(level, E.skillFor(skills, c))) + (skills.ring?.[c] ? 1 : 0) <= 0)) {
    return { ...odds, success: 0 };
  }
  return odds;
}

export default function CraftScreen({ cardsHint, goMe, active = true }: { cardsHint: Card[] | null; goMe: () => void; active?: boolean }) {
  const [cards, setCards] = useState<Card[] | null>(cardsHint);
  const [pending, setPending] = useState<Pending[]>([]);
  const [unpaired, setUnpaired] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [save, setSave] = useState<Save>(fresh());
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [view, setView] = useState<'bench' | 'recipes' | 'shelf'>('bench');
  const [lines, setLines] = useState<Line[]>([]);
  const [base, setBase] = useState(LINKS.website);
  const [sending, setSending] = useState('');
  const sendingFor = useRef(new Set<string>());
  const [burst, setBurst] = useState<Burst>(null);
  const [tick, setTick] = useState(0);
  const [find, setFind] = useState('');
  const [all, setAll] = useState(false);
  const [desynth, setDesynth] = useState(false);   // (2026-12-10, Akiraheaven) the recipe list shows desynthesis
  const [recipeIndex, setRecipeIndex] = useState(0);
  const recipeScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const recipeAnchor = useRef(0);
  const recipeOffset = useRef(0);
  const { height, fontScale } = useWindowDimensions();
  useEffect(() => { setRecipeIndex(0); }, [who]);
  const saveRef = useRef<Save>(save);
  const saveFor = useRef<string | null>(null);     // whose save saveRef holds (timers and the sender outlive a render)
  const lineId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMe = useRef(0);

  // Keep cards and the queue from the same snapshot. A late read must not undo a send.
  const revision = useRef(0);
  const refresh = useCallback(async (hint?: Card[] | null) => {
    lastMe.current = Date.now();
    const request = ++revision.current;
    const current = () => revision.current === request;
    if (request === 1) {
      const cached = await cachedMe();
      if (!current()) return null;
      if (cached) { setCards(cached.cards); setPending(cached.pending || []); }
      else if (hint) setCards(hint);
    }
    const out = await me(current);
    if (!current()) return null;
    if (out.unpaired) setUnpaired(true);
    if (out.cards && Array.isArray(out.pending)) {
      setCards(out.cards);
      setPending(out.pending);
      setUnpaired(false);
    }
    return out;
  }, []);
  useEffect(() => { void refresh(cardsHint); }, [cardsHint, refresh]);
  useEffect(() => { setWho((w) => w || cards?.[0]?.name || null); }, [cards]);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  // A world can restart while this screen stays open. Refresh the card and pending list together.
  useEffect(() => {
    if (!active) return;
    const check = () => { if (Date.now() - lastMe.current >= 60000) void refresh(); };
    check();
    const timer = setInterval(check, 60000);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [active, refresh]);

  useEffect(() => {
    if (!who) return;
    let obsolete = false;
    setLoadedFor(null);
    setSending('');
    saveFor.current = null;
    (async () => {
      const got = await getJSON<Save>('craft.' + who, fresh());
      if (obsolete) return;
      const s: Save = { ...fresh(), ...got, bench: { ...E.freshBench(), ...(got.bench || {}) } };
      saveRef.current = s;
      saveFor.current = who;
      setSave(s);
      setLines([]);
      setLoadedFor(who);
    })();
    return () => { obsolete = true; };
  }, [who]);

  const card = cards?.find((c) => c.name === who) || null;
  const update = (fn: (s: Save) => void) => {
    if (!saveFor.current) return;                  // between two characters: nothing of the old one is written to the new
    const s: Save = JSON.parse(JSON.stringify(saveRef.current));
    fn(s);
    saveRef.current = s;
    setSave(s);
    setJSON('craft.' + saveFor.current, s);
  };
  const say = (text: string, kind?: Line['kind']) => setLines((l) => [...l.slice(-40), { id: ++lineId.current, text, kind }]);

  // ------------------------------------------------------------------ what the character has right now
  const pendingFor = pending.filter((p, i) => p.char === who && pending.findIndex((q) => q.id === p.id) === i);
  // (2026-12-04) crafting gear worn here (ToolGear): skill for the odds, guild rings
  const [gear, setGear] = useState<Bonus>(NO_BONUS);
  // (2026-12-03, Hurami: Fish and Craft showed different gil) bait bought in Fish and not listed by xiforever.com yet
  const [fishGil, setFishGil] = useState(0);
  const listedIds = pendingFor.map((p) => p.id).join(',');
  useEffect(() => {
    if (!who) { setFishGil(0); return; }
    let gone = false;
    const look = () => spentElsewhere('fish', who, new Set(listedIds.split(','))).then((g) => { if (!gone) setFishGil(g); }).catch(() => {});
    look();
    const t = setInterval(look, active ? 5000 : 30000);
    return () => { gone = true; clearInterval(t); };
  }, [active, who, listedIds]);
  const outbox = save.outbox && !pendingFor.some((p) => p.id === save.outbox!.id) ? save.outbox : null;
  const mode = card?.hardcore?.mode || 0;
  const world: E.World = useMemo(() => {
    const c = card?.craft;
    if (!c) return E.DEFAULT_WORLD;
    return { rate: c.rate, hq: c.hq, cap: c.cap, spec: c.spec, modern: c.modern, ahRate: c.ahRate,
      tags: [0, ...c.tags.map((t) => E.TAGS.indexOf(t)).filter((i) => i > 0)], ah: c.ah && !(mode >= 1 && mode <= 3) };
  }, [card, mode]);
  /** Everything the engine needs, as it is this moment (the card, less what is on its way and what the bench holds). */
  const sessionOf = useCallback((s: Save): E.Session | null => {
    if (!card?.craft) return null;
    const parts: CraftPart[] = pendingFor.map((p) => p.craft).filter(Boolean) as CraftPart[];
    if (outbox?.craft) parts.push(outbox.craft);
    const rank = E.CRAFTS.map((name) => card.crafts[name]?.rank || 0);
    // Match launcher_armory.apply_craft in report order. Each gain stops at
    // the guild cap, and a specialization loss can follow a capped gain.
    const skill = E.CRAFTS.map((name, i) => {
      let value = Math.round((card.crafts[name]?.skill || 0) * 10);
      const limit = (rank[i] + 1) * 100;
      const changes = parts.map(p => p.skills[name] || 0);
      changes.push(s.bench.skill[i] || 0);
      for (const change of changes) {
        value = Math.max(0, Math.min(value + change, Math.max(value, limit)));
      }
      return value;
    });
    const bags: Record<number, number> = {};
    card.craft.bags.forEach(([id, n]) => { bags[id] = (bags[id] || 0) + n; });
    parts.forEach((p) => p.used.forEach((u) => { bags[u.item] = (bags[u.item] || 0) - u.count; }));
    Object.entries(s.bench.used).forEach(([id, n]) => { bags[Number(id)] = (bags[Number(id)] || 0) - n; });
    Object.keys(bags).forEach((id) => { if (bags[Number(id)] <= 0) delete bags[Number(id)]; });
    // (2026-12-06) gil from selling here (sent or not yet) can be spent at once: the launcher adds it before taking what was spent
    const applyGil = (balance: number, earned: number, spent: number) =>
      Math.max(0, Math.min(999999999, balance + earned) - spent);
    let gil = pendingFor.reduce((balance, p) => applyGil(balance, p.craft?.earned || 0, p.gil), card.gil);
    if (outbox?.craft) gil = applyGil(gil, outbox.craft.earned || 0, outbox.craft.gil);
    gil = applyGil(gil, s.bench.earned || 0, s.bench.gil + fishGil);
    return { world, skills: { skill, rank, bonus: gear.craft, ring: gear.ring }, keys: card.craft.keys, bags, gil,
      bench: JSON.parse(JSON.stringify(s.bench)), rebuy: s.rebuy, keep: s.keep, stopAtCap: !!s.stopCap,
      sellTo: s.sellTo === 'ah' && !world.ah ? null : s.sellTo || null,
      sellPrized: s.sellTo === 'ah' && !!world.ah && !!s.sellAll };
  }, [card, pendingFor, outbox, world, fishGil, gear]);
  const now = sessionOf(save);
  const recipe = save.recipe ? E.RECIPE[save.recipe] || null : null;
  const live = useRef({ sessionOf, recipe, who });
  live.current = { sessionOf, recipe, who };

  // ------------------------------------------------------------------ sending to the character
  const flush = useCallback(async () => {
    const name = saveFor.current;
    if (!name || sendingFor.current.has(name)) return;
    sendingFor.current.add(name);
    try {
      // A retry keeps its original id. A second pass picks up work saved behind it.
      for (let pass = 0; pass < 2; pass++) {
        const s = saveRef.current;
        if (saveFor.current !== name || (!s.outbox && !hasWork(s.bench))) return;
        if (!s.outbox) {
          update((d) => {
            d.outbox = { id: newId(), char: name, catches: [], skill: 0, gil: 0, gilFound: 0, bait: [], craft: partOf(d.bench) };
            d.bench = { ...E.freshBench(), stock: d.bench.stock };
          });
        }
        const out = saveRef.current.outbox!;
        if (out.char !== name) return;
        setSending('Sending to your character...');
        const res = await sendReport(out);
        let queued = true;
        if (res.ok && res.again) {
          // The hub returns "again" for both queued and already imported reports.
          const snapshot = await refresh();
          if (!snapshot?.cards || !Array.isArray(snapshot.pending)) {
            if (saveFor.current === name && saveRef.current.outbox?.id === out.id) {
              setSending('Report received. Could not check the queue. Use Send now to retry the same report.');
            }
            return;
          }
          queued = snapshot.pending.some((p) => p.char === name && p.id === out.id);
        } else if (res.ok) {
          revision.current++;
          setPending((p) => p.some((x) => x.id === out.id) ? p
            : [...p, { id: out.id, char: out.char, made: Date.now() / 1000, count: 0, skill: 0, gil: out.craft?.gil || 0, craft: out.craft }]);
        }
        // A late reply belongs to the original save. The hub can acknowledge that id again on return.
        if (saveFor.current !== name || saveRef.current.outbox?.id !== out.id) return;
        if (!res.ok) {
          setSending(res.offline ? 'Offline. Your crafts are saved for retry.' : res.error || 'Not sent yet.');
          return;
        }
        update((d) => { d.outbox = null; });
        setSending(queued ? 'Sent. Crafting changes apply when your world starts.' : 'Report received. It is no longer in the queue.');
      }
    } finally {
      sendingFor.current.delete(name);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const soon = () => {
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(flush, 15000);
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st0) => { if (st0 !== 'active') flush(); });
    const t = setInterval(flush, 120000);
    return () => { sub.remove(); clearInterval(t); };
  }, [flush]);

  // ------------------------------------------------------------------ crafting
  /** Put a finished step into the save and say what happened. Returns false when it could not be made. */
  const settle = (r: E.Recipe, x: E.Session, step: E.Step, quiet = false): boolean => {
    if (!step.ok) return false;
    update((d) => {
      d.bench = x.bench;
      d.total += 1;
      if (step.outcome === 'fail') d.breaks += 1;
      else if (step.outcome !== 'nq') d.hq += 1;
    });
    if (quiet) return true;
    step.bought.forEach((b) => say(`Bought ${b.n} ${E.itemName(b.id)} for ${(b.n * b.price).toLocaleString()} gil (${b.source === 'ah' ? 'auction house' : 'shop'}).`, 'info'));
    if (step.outcome === 'fail') {
      const lost: Record<number, number> = {};
      step.lost.forEach((id) => { lost[id] = (lost[id] || 0) + 1; });
      const list = Object.entries(lost).map(([id, n]) => `${n} ${E.itemName(Number(id))}`).join(', ');
      say(`The ${r.desynth ? 'desynthesis' : 'synthesis'} failed. ${list ? `Lost: ${list}.` : 'Only the crystal was lost.'}`, 'bad');
      sfx('lost');
    } else {
      const hq = step.outcome !== 'nq';
      say(`${hq ? 'High quality! ' : ''}${r.desynth ? 'Got' : 'Made'} ${step.qty} ${E.itemName(step.item)}${step.sold ? `, sold for ${step.sold.toLocaleString()} gil` : x.keep ? ' (kept on the shelf)' : ''}.`, 'good');
      sfx(hq ? 'gold' : 'catch');
    }
    step.ups.forEach((u) => {
      const total = x.skills.skill[u.craft];
      if (u.amount > 0) {
        say(`${E.CRAFTS[u.craft]} skill rises ${E.fmtSkill(u.amount)} (${E.fmtSkill(total)}).`, 'skill');
        if (Math.floor(total / 10) > Math.floor((total - u.amount) / 10)) { say(`${E.CRAFTS[u.craft]} reaches level ${Math.floor(total / 10)}!`, 'skill'); sfx('levelup'); }
        else sfx('skill', 0.6);
        if (total >= (x.skills.rank[u.craft] + 1) * 100) say(capLine(E.CRAFTS[u.craft], x.skills.rank[u.craft]), 'info');
      } else {
        say(`${E.CRAFTS[u.craft]} skill falls ${E.fmtSkill(-u.amount)} (crafting specialization).`, 'bad');
      }
    });
    const [item] = step.outcome === 'fail' ? [0] : [step.item];
    setBurst({ at: Date.now(), kind: step.outcome === 'fail' ? 'fail' : step.outcome === 'nq' ? 'nq' : 'hq',
      icon: item ? `${base}/armory/i/${item}.png` : undefined,
      label: step.outcome === 'fail' ? (r.desynth ? 'Desynthesis failed' : 'Synthesis failed') :
        `${step.outcome === 'nq' ? '' : 'HQ! '}${E.itemName(step.item)}${step.qty > 1 ? ` x${step.qty}` : ''}` });
    return true;
  };

  /** (2026-12-06, notsensible) Sell everything of one item on the shelf. */
  const sellShelf = (id: number, to: E.SellTo) => {
    const w = live.current.sessionOf(saveRef.current)?.world;
    if (!w) return;
    let got = 0;
    const n = saveRef.current.bench.stock[id] || 0;
    update((d) => { got = E.sell(d.bench, id, n, w, to); });
    if (got) { say(`Sold ${n} ${E.itemName(id)} ${to === 'ah' ? 'on the auction house' : 'to an NPC'} for ${got.toLocaleString()} gil.`, 'good'); sfx('gold', 0.6); soon(); }
  };

  const stop = (text?: string) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saveRef.current.run) update((d) => { d.run = null; });
    if (text) say(text, 'info');
    setTick((n) => n + 1);
  };

  const finish = () => {
    timer.current = null;
    const s = saveRef.current;
    const run = s.run;
    const r = run ? E.RECIPE[run.recipe] : null;
    const x = live.current.sessionOf(s);
    if (!run || !r || !x) return stop();
    const step = E.craftOnce(r, x);
    if (!settle(r, x, step)) return stop(`Crafting stopped: ${WHY[(step as any).why] || 'it cannot be made'}.`);
    soon();
    if (run.auto && x.stopAtCap && E.capped(r, x.skills, x.world)) return stop(`Auto-craft stopped: ${WHY.cap}.`);
    if (!run.auto) return stop();
    if (run.left !== undefined && run.left <= 1) return stop('Auto-craft finished: that was the number you asked for.');
    begin(r, true, run.left !== undefined ? run.left - 1 : undefined);
  };

  /** Start one craft (30 seconds). Nothing is used until it finishes. */
  const begin = (r: E.Recipe, auto: boolean, left?: number) => {
    const x = live.current.sessionOf(saveRef.current);
    if (!x) return;
    const why = E.blocked(r, x.skills, x.world, x.keys, (id) => E.holding(x, id) + (x.bench.made[id] || 0));
    const short = E.shortFor(r, x);
    const stuck = why || (auto && x.stopAtCap && E.capped(r, x.skills, x.world) ? 'cap' : null) || (short.missing.length && (!x.rebuy || short.cost === Infinity) ? 'materials' : short.cost > x.gil ? 'gil' : null);
    if (stuck) return stop(`Can't craft ${r.name}: ${WHY[stuck]}.`);
    update((d) => { d.run = left !== undefined ? { at: Date.now(), recipe: r.id, auto, left } : { at: Date.now(), recipe: r.id, auto }; });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(finish, E.CRAFT_SECONDS * 1000);
    sfx('cast', 0.5);
    setTick((n) => n + 1);
  };

  /** A craft was on the bench while the app was away: finish it, and with Auto on craft the time that passed. */
  const resume = () => {
    const s = saveRef.current;
    const run = s.run;
    const r = run ? E.RECIPE[run.recipe] : null;
    if (!run || !r) return;
    const elapsed = Date.now() - run.at;
    if (elapsed < E.CRAFT_SECONDS * 1000) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(finish, E.CRAFT_SECONDS * 1000 - elapsed);
      return;
    }
    const x = live.current.sessionOf(s);
    if (!x) return;
    if (!run.auto) { finish(); return; }
    const before = [...x.skills.skill];
    const got = E.catchUp(r, x, run.at, Date.now(), Math.random, run.left !== undefined ? run.left : Infinity);
    const made: Record<number, number> = {};
    let hq = 0, breaks = 0, spent = 0, gained = 0;
    got.steps.forEach((st0) => {
      if (st0.outcome === 'fail') breaks += 1; else { made[st0.item] = (made[st0.item] || 0) + st0.qty; if (st0.outcome !== 'nq') hq += 1; }
      st0.bought.forEach((b) => { spent += b.n * b.price; });
      gained += st0.sold;
    });
    update((d) => { d.bench = x.bench; d.total += got.steps.length; d.hq += hq; d.breaks += breaks; });
    const mins = Math.round(Math.min(elapsed, E.CATCHUP_HOURS * 3600000) / 60000);
    const list = Object.entries(made).map(([id, n]) => `${n} ${E.itemName(Number(id))}`).join(', ');
    say(`While you were away (${mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`}): ${got.steps.length} crafts`
      + `${list ? `, made ${list}` : ''}${hq ? ` (${hq} high quality)` : ''}${breaks ? `, ${breaks} failed` : ''}${spent ? `, ${spent.toLocaleString()} gil spent` : ''}${gained ? `, ${gained.toLocaleString()} gil from selling` : ''}.`,
      got.steps.length ? 'good' : 'info');
    E.CRAFTS.forEach((name, i) => {
      const d = x.skills.skill[i] - before[i];
      if (d) say(`${name} skill ${d > 0 ? 'rose' : 'fell'} ${E.fmtSkill(Math.abs(d))} while you were away (${E.fmtSkill(x.skills.skill[i])}).`, 'skill');
    });
    soon();
    if (got.stopped) stop(`Crafting stopped: ${WHY[got.stopped.why] || 'it cannot be made'}.`);
    else if (run.left !== undefined && run.left - got.steps.length <= 0) stop('Auto-craft finished: that was the number you asked for.');
    else begin(r, true, run.left !== undefined ? run.left - got.steps.length : undefined);
  };
  // once this character's save and card are both here; and whenever the app comes back to the front
  const ready = loadedFor === who && !!card?.craft;
  useEffect(() => { if (ready) resume(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // (2026-12-04, Syfin: in the browser, auto-craft did not go on with the phone's screen off) a hidden page's timers
    // are slowed or frozen, so the next craft's timer is stopped when the app leaves the front; coming back, resume()
    // crafts the time that passed since the craft on the bench began, the way Fishing catches up
    const sub = AppState.addEventListener('change', (st0) => {
      if (st0 === 'active') { if (ready) resume(); }
      else if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    });
    return () => sub.remove();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (sendTimer.current) clearTimeout(sendTimer.current); }, []);
  // the seconds left, once a second while a craft is on the bench and the screen shows
  useEffect(() => {
    if (!save.run || !active) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [save.run, active]);

  const buyFor = (crafts: number) => {
    if (!recipe) return;
    const x = sessionOf(saveRef.current);
    if (!x) return;
    const need = E.needOf(recipe);
    const crystal = E.crystalFor(recipe, x);
    need[crystal] = (need[crystal] || 0) + 1;
    let spent = 0, bought = 0, short = false;
    Object.entries(need).forEach(([key, n]) => {
      const id = Number(key);
      const want = n * crafts - E.holding(x, id);
      if (want <= 0) return;
      const got = E.buy(x, id, want);
      if (got) { spent += got.n * got.price; bought += got.n; } else short = true;
    });
    if (bought) { update((d) => { d.bench = x.bench; }); sfx('select'); soon(); }
    say(bought ? `Bought ${bought} materials for ${spent.toLocaleString()} gil${short ? ' (some could not be bought)' : ''}.`
      : short ? "Couldn't buy: not sold to you, or not enough gil." : 'You already have enough for that.', 'info');
  };
  const buyOne = (id: number, n: number) => {
    const x = sessionOf(saveRef.current);
    if (!x) return;
    const got = E.buy(x, id, n);
    if (!got) return say(`Couldn't buy ${E.itemName(id)}: not sold to you, or not enough gil.`, 'info');
    update((d) => { d.bench = x.bench; });
    sfx('select');
    soon();
  };

  // ------------------------------------------------------------------ screens
  if (unpaired && !cards?.length) {
    return <ScrollView contentContainerStyle={st.wrap}><PairBox onPaired={async () => { const o = await refresh(); if (o?.cards) setWho(o.cards[0]?.name || null); }} /></ScrollView>;
  }
  if (!cards || !cards.length || !card) {
    return (
      <View style={st.wrap}>
        <Win title="Craftzilla">
          <T style={st.p}>Crafting needs one of your characters. Press <T style={{ fontFamily: F.bold }}>SYNC NOW</T> on the launcher's Characters page, then open Me and pull down.</T>
          <Btn small label="Go to Me" onPress={goMe} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Win>
      </View>
    );
  }
  const head = (
    <View style={st.head}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
        {cards.map((c) => (
          <Pressable key={c.name} onPress={() => { if (c.name !== who) { stop(); flush(); setBurst(null); setWho(c.name); } }} style={[st.chip, c.name === who && st.chipOn]}>
            <Image source={faceOf(c.race, c.face)} style={st.chipFace} />
            <T style={[st.chipName, c.name === who && { color: C.chipOnText }]}>{c.name}</T>
          </Pressable>
        ))}
      </ScrollView>
      {sending ? <T style={st.sending}>{sending}</T> : null}
    </View>
  );
  if (loadedFor !== who) {
    return <View style={st.wrap}>{head}<T style={st.note}>Loading crafting data...</T></View>;
  }
  if (!now) {
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        {head}
        <Win title="Craftzilla">
          <T style={st.p}>{who}'s bags haven't reached the app yet. Update the launcher, press <T style={{ fontFamily: F.bold }}>PLAY</T> once (or SYNC NOW on its Characters page), then come back here.</T>
          <Btn small label="Look again" onPress={() => refresh()} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Win>
      </ScrollView>
    );
  }
  const x = now;
  const have = (id: number) => E.holding(x, id);
  const shelfCount = Object.values(save.bench.stock).reduce((n, v) => n + v, 0);
  const delivery = craftDelivery(pendingFor, outbox, save.bench);
  const projection = (craft?: number) => {
    const before = craft === undefined ? undefined : Math.round((card.crafts[E.CRAFTS[craft]]?.skill || 0) * 10);
    const values: string[] = [];
    if (craft !== undefined && before !== undefined && before !== x.skills.skill[craft]) {
      values.push(`${E.CRAFTS[craft]} ${E.fmtSkill(before)}`);
    }
    if (card.gil !== x.gil) values.push(`${card.gil.toLocaleString()} gil`);
    return values.length ? <T style={st.note}>Last sync · {values.join(' · ')}. Craftzilla includes pending changes.</T> : null;
  };

  if (view === 'recipes') {
    const tab = save.tab;
    const mine = Math.floor(x.skills.skill[tab] / 10);
    const { rows, page, pages, first, end, total } = recipePage(tab, x.world.tags, mine, all, desynth, find, recipeIndex);
    const pinSearch = height >= 540 * Math.max(1, fontScale);
    const turnPage = (next: number) => {
      setRecipeIndex(next);
      // Avoid jumping past the craft selector when a search starts near the top.
      if (recipeOffset.current > recipeAnchor.current) recipeScroll.current?.scrollTo({ y: recipeAnchor.current, animated: false });
    };
    const search = (value: string) => { setFind(value); turnPage(0); };
    const arrow = (forward: boolean) => {
      const disabled = forward ? page === pages - 1 : page === 0;
      return (
        <Pressable accessibilityRole="button" accessibilityLabel={forward ? 'Next recipe page' : 'Previous recipe page'}
          accessibilityState={{ disabled }} disabled={disabled} onPress={() => turnPage(page + (forward ? 1 : -1))}
          style={({ pressed }) => [st.pageArrow, disabled && { opacity: 0.4 }, pressed && st.rowOn]}>
          <Icon name="back" size={18} color={C.link} style={forward ? { transform: [{ rotate: '180deg' }] } : undefined} />
        </Pressable>
      );
    };
    return (
      <ScrollView ref={recipeScroll} contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={pinSearch ? [1] : []}
        onScroll={e => { recipeOffset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={80}>
        <View onLayout={e => { const { y, height: h } = e.nativeEvent.layout; recipeAnchor.current = y + h; }}>
          {head}
          <Win title="Recipes" right={<Btn small label="‹ Workbench" onPress={() => setView('bench')} style={st.headBtn} />}>
            {/* (2026-12-12, Fishsticks) the eight crafts wrap onto a second row: on Windows a sideways list can't be dragged,
                so the crafts past the window's edge could not be reached */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingBottom: 6 }}>
              {E.CRAFTS.map((name, i) => (
                <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: tab === i }}
                  onPress={() => { turnPage(0); update((d) => { d.tab = i; }); }} style={[st.tab, tab === i && st.chipOn]}>
                  <T style={[st.tabName, tab === i && { color: C.chipOnText }]}>{name}</T>
                  <T style={[st.tabSkill, tab === i && { color: C.chipOnText }]}>{E.fmtSkill(x.skills.skill[i])}</T>
                </Pressable>
              ))}
            </View>
            {/* (2026-12-10, Akiraheaven: "desynth stuff in the app craftzilla") */}
            <View style={st.findRow}>
              <Btn small active={!desynth} label="Synthesis" onPress={() => { setDesynth(false); turnPage(0); }} />
              <Btn small active={desynth} label="Desynthesis" onPress={() => { setDesynth(true); turnPage(0); }} />
            </View>
            <T style={st.note}>{E.CRAFTS[tab]} {E.fmtSkill(x.skills.skill[tab])} · {RANKS[x.skills.rank[tab]] || 'Amateur'} (cap {(x.skills.rank[tab] + 1) * 10}). Skill rises only on recipes above your level.</T>
            {projection(tab)}
          </Win>
        </View>
        <View style={st.recipeTools}>
          <View style={st.findRow}>
            <Field value={find} onChangeText={search} placeholder="Find a recipe" accessibilityLabel="Find a recipe at any level"
              autoCapitalize="none" autoCorrect={false} boxStyle={{ flexGrow: 1, flexBasis: 128 }} />
            {find ? <Btn small label="Clear" onPress={() => search('')} /> :
              <Btn small label={all ? 'Near my level' : 'All levels'} onPress={() => { setAll(!all); turnPage(0); }} />}
          </View>
          <View style={st.pager}>
            {pages > 1 && arrow(false)}
            <View accessibilityLiveRegion="polite" style={st.pageCount}>
              <T style={st.range}>{total ? `${first}–${end} of ${total}` : 'No matches'}</T>
              <T style={[st.rowSub, { textAlign: 'center' }]}>{E.CRAFTS[tab]} · {all || find.trim() ? 'All levels' : 'Near my level'}</T>
            </View>
            {pages > 1 && arrow(true)}
          </View>
        </View>
        <Pane style={st.results}>
          {rows.length ? rows.map((r) => {
            const why = E.blocked(r, x.skills, x.world, x.keys, (id) => have(id));
            const o = displayOdds(r, x.skills, x.world);
            const up = r.skills.some(([c, lv]) => lv > Math.floor(x.skills.skill[c] / 10) && x.skills.skill[c] < (x.skills.rank[c] + 1) * 100);
            const need = E.needOf(r);
            return (
              <Pressable key={r.id} accessibilityRole="button" accessibilityState={{ disabled: why === 'skill' }}
                disabled={why === 'skill'} onPress={() => { stop(); setBurst(null); update((d) => { d.recipe = r.id; }); setView('bench'); sfx('select'); }}
                style={({ pressed }) => [st.row, pressed && st.rowOn, why === 'skill' && { opacity: 0.45 }]}>
                <View style={[st.dot, { backgroundColor: E.ELEMENT_COLORS[E.elementOf(r.crystal)] }]} />
                <View style={{ flex: 1 }}>
                  <T style={st.rowText}>{r.level} · {r.name}{!r.desynth && r.qty[0] > 1 ? ` x${r.qty[0]}` : ''}</T>
                  <T style={st.rowSub} numberOfLines={2}>{r.desynth
                    ? `gives ${r.results.filter((id, i, a) => a.indexOf(id) === i).map((id) => E.itemName(id)).join(' or ')}`
                    : Object.entries(need).map(([id, n]) => `${n > 1 ? `${n} ` : ''}${E.itemName(Number(id))}`).join(', ')}
                    {r.skills.length > 1 ? ` · also ${r.skills.filter(([c]) => c !== r.craft).map(([c, lv]) => `${E.CRAFTS[c]} ${lv}`).join(', ')}` : ''}</T>
                </View>
                <View style={{ alignItems: 'flex-end', maxWidth: '32%' }}>
                  <T style={[st.rowSub, up && !why && { color: C.feedSkill, fontFamily: F.bold }]}>
                    {why === 'key' ? `needs ${E.KEY_ITEMS[String(r.ki)] || 'a key item'}` : why === 'skill' ? 'too hard' : why === 'rare' ? 'you have it' : up ? 'skill up' : ''}</T>
                  <T style={st.rowSub}>{Math.round(o.success)}%</T>
                </View>
              </Pressable>
            );
          }) : <T style={st.none}>{find.trim() ? 'Try a different name or clear the search.' :
            all ? 'No recipes for this craft in your world.' : 'Try All levels to see more recipes.'}</T>}
        </Pane>
        {pages > 1 && !pinSearch && <View style={[st.pager, st.lastPage]}>
          {arrow(false)}
          <T style={st.range}>Page {page + 1} of {pages}</T>
          {arrow(true)}
        </View>}
      </ScrollView>
    );
  }

  if (view === 'shelf') {
    const stock = Object.entries(save.bench.stock).sort((a, b) => E.itemName(Number(a[0])).localeCompare(E.itemName(Number(b[0]))));
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        {head}
        <Win title="The shelf" right={<Btn small label="‹ Workbench" onPress={() => setView('bench')} style={st.headBtn} />}>
          <T style={st.p}>Things you bought here, and results you chose to keep for more crafting. They are used before the things in {who}'s bags. Send them home for delivery when your world starts.</T>
          <Pane>
            {stock.length ? stock.map(([id, n]) => (
              // (2026-12-08, TinyRhino: on a phone the name was squashed into one-letter columns beside three buttons)
              // two lines: the item and how many on top, its buttons under it
              <View key={id} style={st.shelfItem}>
                <View style={st.shelfTop}>
                  <ItemIcon id={Number(id)} base={base} size={24} />
                  <T style={[st.rowText, { color: C.ink }]}>{E.itemName(Number(id))}</T>
                  <T style={st.rowSub}>x{n}</T>
                </View>
                <View style={st.shelfBtns}>
                  <Btn small label="Send home" onPress={() => { update((d) => { E.sendHome(d.bench, Number(id)); }); soon(); }} />
                  {E.sellPriceOf(Number(id), x.world, 'npc') > 0
                    ? <Btn small label={`Sell ${(E.sellPriceOf(Number(id), x.world, 'npc') * n).toLocaleString()}g`} onPress={() => { sellShelf(Number(id), 'npc'); }} /> : null}
                  {E.sellPriceOf(Number(id), x.world, 'ah') > 0
                    ? <Btn small label={`AH ${(E.sellPriceOf(Number(id), x.world, 'ah') * n).toLocaleString()}g`} onPress={() => { sellShelf(Number(id), 'ah'); }} /> : null}
                </View>
              </View>
            )) : <T style={st.none}>The shelf is empty.</T>}
          </Pane>
          {stock.length ? <Btn label="Send everything home" onPress={() => { update((d) => { E.sendHome(d.bench); }); flush(); }} style={{ marginTop: 8 }} /> : null}
          {delivery.unsent ? <Btn label="Send now" onPress={() => flush()} style={{ marginTop: 8 }} /> : null}
          <T style={[st.note, { marginTop: 10 }]}>{delivery.message || 'No crafting changes waiting.'}</T>
          {projection()}
        </Win>
      </ScrollView>
    );
  }

  // the workbench
  const running = save.run && recipe && save.run.recipe === recipe.id ? save.run : null;
  const left = running ? Math.max(0, Math.ceil((running.at + E.CRAFT_SECONDS * 1000 - Date.now()) / 1000)) : 0;
  const phase: Phase = running ? 'work' : 'idle';
  const o = recipe ? displayOdds(recipe, x.skills, x.world) : null;
  const short = recipe ? E.shortFor(recipe, x) : null;
  const need = recipe ? E.needOf(recipe) : {};
  const crystal = recipe ? E.crystalFor(recipe, x) : 0;
  const why = recipe ? E.blocked(recipe, x.skills, x.world, x.keys, (id) => have(id) + (x.bench.made[id] || 0)) : null;
  const rows: [number, number][] = recipe ? [[crystal, 1], ...Object.entries(need).map(([id, n]) => [Number(id), n] as [number, number])] : [];
  void tick;
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      {head}
      <View style={st.stats}>
        <Stat label={recipe ? E.CRAFTS[recipe.craft] : 'Crafting'} value={recipe ? E.fmtSkill(x.skills.skill[recipe.craft]) : '-'}
          sub={recipe ? `cap ${(x.skills.rank[recipe.craft] + 1) * 10} · ${RANKS[x.skills.rank[recipe.craft]] || 'Amateur'}` : undefined} />
        <Stat label="Gil" value={x.gil.toLocaleString()} />
        <Stat label="Crafted" value={String(save.total)} sub={save.total ? `${save.hq} HQ · ${save.breaks} failed` : undefined} />
      </View>
      {projection(recipe?.craft)}
      <ToolGear game="craft" card={card} base={base} crafts={E.CRAFTS} locked={!!running} onBonus={setGear} />
      <Win title={recipe ? recipe.desynth ? `Desynthesis: ${recipe.name}` : `${recipe.name}${recipe.qty[0] > 1 ? ` x${recipe.qty[0]}` : ''}` : 'Craftzilla'} style={{ marginTop: 10 }}
        right={<Btn small label="Recipes ›" onPress={() => setView('recipes')} style={st.headBtn} />}>
        <Scene phase={phase} element={recipe ? E.elementOf(crystal) : 6} start={running?.at || 0} seconds={E.CRAFT_SECONDS} burst={burst} active={active} />
        {!recipe ? (
          <>
            <T style={[st.p, { marginTop: 10 }]}>Biscuit is ready to work. Pick a recipe: he uses the materials in {who}'s bags, or you can buy them here.</T>
            <Btn primary label="Pick a recipe" onPress={() => setView('recipes')} />
          </>
        ) : (
          <>
            <View style={st.meterRow}>
              <View style={st.meter}><View style={[st.meterFill, { width: `${running ? Math.min(100, 100 - (left / E.CRAFT_SECONDS) * 100) : 0}%`,
                backgroundColor: E.ELEMENT_COLORS[E.elementOf(crystal)] }]} /></View>
              <T style={st.left}>{running ? `${left}s` : `${E.CRAFT_SECONDS}s`}</T>
            </View>
            <T style={st.note}>{recipe.skills.map(([c, lv]) => `${E.CRAFTS[c]} ${lv} (you ${E.fmtSkill(x.skills.skill[c])}${gear.craft[c] ? ` +${gear.craft[c]} gear` : ''})`).join(' · ')}
              {o ? ` · success ${Math.round(o.success)}%${o.hq ? ` · HQ ${o.hq < 10 ? o.hq.toFixed(1) : Math.round(o.hq)}%` : ''}` : ''}</T>
            {why ? <T style={[st.note, { color: C.feedBad }]}>Can't be made: {WHY[why]}{why === 'key' ? ` (${E.KEY_ITEMS[String(recipe.ki)] || 'key item'})` : ''}.</T> : null}
            <View style={st.tools}>
              {running
                ? <Btn primary label={running.auto ? (running.left !== undefined ? `Stop auto-craft (${running.left} to go)` : 'Stop auto-craft') : 'Stop'} onPress={() => stop('Stopped. Nothing was used.')} wrap style={st.tool} />
                : <>
                  <Btn primary label="Craft" disabled={!!why} onPress={() => begin(recipe, false)} wrap style={st.tool} />
                  <Btn label={save.times ? `Auto-craft x${save.times}` : 'Auto-craft'} disabled={!!why} onPress={() => begin(recipe, true, save.times || undefined)} wrap style={st.tool} />
                </>}
            </View>
            {/* (2026-12-12, Minx, FalconX51) how many Auto-craft makes; empty = until the materials or the gil run out */}
            <View style={st.tools}>
              <Field value={save.times ? String(save.times) : ''} placeholder="Auto-craft how many? (empty: until you run out)" keyboardType="number-pad" maxLength={4}
                onChangeText={(t) => update((d) => { const n = parseInt(t.replace(/[^0-9]/g, ''), 10); d.times = n > 0 ? Math.min(n, 9999) : 0; })} boxStyle={{ flex: 1 }} />
            </View>
            <View style={st.tools}>
              <Btn small active={save.rebuy} label={`Auto-rebuy: ${save.rebuy ? 'on' : 'off'}`} onPress={() => update((d) => { d.rebuy = !d.rebuy; })} wrap style={st.tool} />
              <Btn small active={save.keep} label={`Results: ${save.keep ? 'keep here' : 'send home'}`} onPress={() => update((d) => { d.keep = !d.keep; })} wrap style={st.tool} />
              <Btn small active={!!save.sellTo} label={`Sell results: ${sellLabel(save.sellTo, !!save.sellAll)}`}
                onPress={() => update((d) => { [d.sellTo, d.sellAll] = nextSell(d.sellTo, !!d.sellAll, !!x.world.ah); })} wrap style={st.tool} />
              <Btn small active={!!save.stopCap} label={`Stop at skill cap: ${save.stopCap ? 'on' : 'off'}`} onPress={() => update((d) => { d.stopCap = !d.stopCap; })} wrap style={st.tool} />
            </View>
            <Strip title="Materials" right={short && short.missing.length && short.cost !== Infinity
              ? <T style={st.rowSub}>missing: {short.cost.toLocaleString()} gil</T> : undefined} />
            <Pane>
              {rows.map(([id, n]) => {
                const offer = E.offerOf(id, x.world);
                const mine = have(id);
                return (
                  <View key={id} style={st.row}>
                    <ItemIcon id={id} base={base} size={24} />
                    <View style={{ flex: 1 }}>
                      <T style={[st.rowText, { color: mine >= n ? C.ink : C.feedBad }]}>{E.itemName(id)}</T>
                      <T style={st.rowSub}>have {mine} / need {n}{offer ? ` · ${offer.price.toLocaleString()} gil (${offer.source === 'ah' ? 'auction' : 'shop'})`
                        : world.ah ? ' · not sold' : ' · not sold in shops'}</T>
                    </View>
                    {offer ? <>
                      <Btn small label="+1" onPress={() => buyOne(id, 1)} />
                      <Btn small label="+12" onPress={() => buyOne(id, 12)} />
                    </> : null}
                  </View>
                );
              })}
            </Pane>
            <View style={st.tools}>
              <Btn small label="Buy for 1 craft" onPress={() => buyFor(1)} wrap style={st.tool} />
              <Btn small label="Buy for 12 crafts" onPress={() => buyFor(12)} wrap style={st.tool} />
            </View>
          </>
        )}
        <View style={st.tools}>
          <Btn small label={`Shelf${shelfCount ? ` (${shelfCount})` : ''}`} onPress={() => setView('shelf')} wrap style={st.tool} />
          <Btn small label="Send now" onPress={() => flush()} disabled={!delivery.unsent} wrap style={st.tool} />
        </View>
        {delivery.message ? <T style={st.note}>{delivery.message}</T> : null}
        {mode >= 1 && mode <= 3 ? <T style={st.note}>Hardcore: the shop sells only what guild and NPC shops sell (no auction house).</T> : null}
        <View style={st.feed}>
          {lines.slice(-12).map((l) => (
            <T key={l.id} style={[st.feedLine, l.kind === 'good' && { color: C.feedGood, fontFamily: F.semi },
              l.kind === 'bad' && { color: C.feedBad }, l.kind === 'skill' && { color: C.feedSkill, fontFamily: F.bold },
              l.kind === 'info' && { color: C.feedInfo }]}>{l.text}</T>
          ))}
        </View>
      </Win>
    </ScrollView>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={st.stat}>
      <T style={st.statLabel}>{label}</T>
      <T style={st.statValue}>{value}</T>
      {sub ? <T style={st.statSub}>{sub}</T> : null}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  p: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
  head: { marginBottom: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.chipBg, borderRadius: 16, paddingRight: 12, borderWidth: 1, borderColor: C.chipEdge },
  chipOn: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  chipFace: { width: 30, height: 28, borderRadius: 14 },
  chipName: { fontFamily: F.semi, fontSize: 14, color: C.chipText },
  tab: { alignItems: 'center', justifyContent: 'center', minHeight: 44, flexGrow: 1, backgroundColor: C.chipBg, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: C.chipEdge },
  tabName: { fontFamily: F.semi, fontSize: 12.5, color: C.chipText },
  tabSkill: { fontFamily: F.bold, fontSize: 13, color: C.chipText },
  stats: { flexDirection: 'row', backgroundColor: C.statBg, borderWidth: 1, borderColor: C.paneEdge, borderRadius: 10, paddingVertical: 6 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statLabel: { fontSize: 11, color: C.dim },
  statValue: { fontFamily: F.bold, fontSize: 19, color: C.accent },
  statSub: { fontSize: 10.5, color: C.dim },
  sending: { fontSize: 12, color: C.onWall, textShadowColor: C.onWallShadow, textShadowRadius: 3, textAlign: 'center', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.rowLine, gap: 6 },
  shelfItem: { paddingHorizontal: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.rowLine, gap: 6 },
  shelfTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shelfBtns: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  rowOn: { backgroundColor: C.rowPressed },
  rowText: { flex: 1, fontFamily: F.semi, fontSize: 14, color: C.link },
  rowSub: { fontSize: 12, color: C.dim },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.35)' },
  none: { fontSize: 13, color: C.dim, padding: 10 },
  note: { fontSize: 12.5, lineHeight: 17, color: C.dim, marginTop: 6 },
  findRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  recipeTools: { backgroundColor: C.winBg, paddingHorizontal: 8, paddingTop: 8, borderColor: C.paneEdge, borderWidth: 1,
    borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingVertical: 4 },
  pageArrow: { minWidth: 46, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: C.paneBg,
    borderColor: C.paneEdge, borderWidth: 1 },
  pageCount: { flex: 1, alignItems: 'center' },
  range: { fontSize: 14, fontFamily: F.bold, color: C.accent, textAlign: 'center', flexShrink: 1 },
  results: { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderWidth: 1, borderTopWidth: 0, borderColor: C.paneEdge },
  lastPage: { backgroundColor: C.winBg, marginTop: 4, paddingHorizontal: 8, borderRadius: 8 },
  feed: { marginTop: 10 },
  feedLine: { fontSize: 14, lineHeight: 20 },
  tools: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  tool: { flexBasis: '47%', flexGrow: 1 },
  headBtn: { marginRight: 4 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  meter: { flex: 1, height: 14, backgroundColor: C.meterBg, borderWidth: 1, borderColor: C.paneEdge, borderRadius: 7, overflow: 'hidden' },
  meterFill: { height: '100%' },
  left: { fontFamily: F.bold, fontSize: 14, color: C.accent, minWidth: 34, textAlign: 'right' },
});
