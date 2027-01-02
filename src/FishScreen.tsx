// FISHING (Play tab): portable fishing. Pick one of your characters, a real fishing spot, a rod and bait from the character's own
// gear, and it fishes by itself, like a fishbot (2026-11-25, the user: "take out the minigame ... it still takes a bit
// to catch a fish, comparable to in game, ... fish up a little less than in game"): see AUTO in fishing/engine.ts.
// While the app is closed the time is fished out when it opens again (at most CATCHUP_HOURS, while the bait lasts,
// and never past DAILY_CATCHES when that is set; 0 = no daily limit, since 2026-12-08). Catches, skill-ups and gil spent are sent to xiforever.com and arrive with the character at the
// launcher's next PLAY (delivery box, fishing skill, gil). Rules and data: src/fishing/engine.ts, src/fishData.json.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import { Btn, C, F, Pane, Seg, T, Win } from './ui';
import { faceOf } from './faces';
import { Card, cachedMe, me, newId, Pending, Report, sendReport, siteUrl, spentElsewhere, tackleChange, tackleGet } from './armory';
import ToolGear from './ToolGearPanel';
import { Bonus, NO_BONUS } from './toolgear';
import { ItemIcon, PairBox } from './MeScreen';
import { getJSON, LINKS, setJSON } from './store';
import * as E from './fishing/engine';
import * as TK from './fishing/tackle';
import { capLine, RANKS, TOP_RANK } from './guildRank';
import { FISH_PIXELS, Phase } from './fishing/Scene';
import FishingStation from './fishing/Station';
import { LAKES } from './fishing/lakes';
import { Swimmer } from './fishing/swimmers';
import { sfx, useMusic } from './sfx';


type Save = {
  starter: boolean;
  bait: Record<string, number>;          // the app's own bait and lures (starter pack, bought), shared between your devices
  tackleBase?: Record<string, number>;   // (2026-12-12) xiforever.com's tackle box when this device last heard from it
  tackleOut?: { id: string; delta: Record<string, number> } | null;   // a change sent and not answered yet
  ownedUsed: Record<string, number>;     // the character's own bait used, not yet sent
  skillHigh: number;                     // best known fishing skill in tenths
  unsent: { catches: Record<string, number>; skill: number; gil: number; gilFound: number };
  outbox: Report | null;                 // a report being sent (kept until xiforever.com has it)
  log: Record<string, { count: number; best: number }>;
  zone: number | null; spot: number | null; rod: number | null; baitPick: string | null;
  seenGear?: string;                     // (2026-11-27) the rod and bait worn in game when the app last looked
  total: number;
  auto: { on: boolean; at: number } | null;          // the auto-fisher: on, and when it last fished (for the catch-up)
  daily: E.Fatigue;                                  // catches in this stretch (the game's fishing fatigue, E.FATIGUE_HOURS)
  junk?: E.JunkMode;                                 // (2026-11-29) what happens to junk (E.JUNK): sent (default), thrown back, repurposed
  junkCount?: number;                                // junk repurposed towards the next 0.1 skill
};
const fresh = (): Save => ({ starter: false, bait: {}, ownedUsed: {}, skillHigh: 0, unsent: { catches: {}, skill: 0, gil: 0, gilFound: 0 },
  outbox: null, log: {}, zone: null, spot: null, rod: null, baitPick: null, total: 0, auto: null, daily: { since: 0, count: 0 } });

type Line = { id: number; text: string; kind?: 'good' | 'bad' | 'skill' | 'info' };
// what the scene shows of the auto-fisher's fight (the result is already known; this only plays it out)
type Show = { fish: E.Fish; stamina: number; arrow: 'L' | 'R' | null; started: number; seconds: number; won: boolean };
type Status = { text: string; fish?: string };

export default function FishScreen({ cardsHint, goMe, active = true, visualsActive = active }: {
  cardsHint: Card[] | null; goMe: () => void; active?: boolean; visualsActive?: boolean;
}) {
  useMusic('fishing', active);   // (2026-11-25) the fishing music while this tab shows
  const [cards, setCards] = useState<Card[] | null>(cardsHint);
  const [pending, setPending] = useState<Pending[]>([]);
  const [unpaired, setUnpaired] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [save, setSave] = useState<Save>(fresh());
  const [craftGil, setCraftGil] = useState(0);    // (2026-12-03) what Craftzilla spent here and hasn't been listed yet
  const [gear, setGear] = useState<Bonus>(NO_BONUS);  // (2026-12-04) fishing gear worn here (ToolGear)
  const lastMe = useRef(0);
  const [view, setView] = useState<'spot' | 'where' | 'shop' | 'log'>('where');
  const [region, setRegion] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [auto, setAuto] = useState(false);
  const [show, setShow] = useState<Show | null>(null);
  const [status, setStatus] = useState<Status>({ text: '' });
  const [session, setSession] = useState({ casts: 0, caught: 0 });
  const [pick, setPick] = useState<'rod' | 'bait' | null>(null);
  const [base, setBase] = useState(LINKS.website);
  const [resume, setResume] = useState(0);
  const [sending, setSending] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [hitTick, setHitTick] = useState(0);
  const [missTick, setMissTick] = useState(0);
  const [bite, setBite] = useState({ id: 0, critical: false, large: false, item: false });
  const [landedFish, setLandedFish] = useState<{ id: number; name: string; size: number; item: boolean; large?: boolean } | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const [loadedFor, setLoadedFor] = useState<string | null>(null);   // whose save is loaded (the game-gear check waits for it)
  const lineId = useRef(0);
  const topSaid = useRef(false);
  const autoRef = useRef(false);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const fightTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const checked = useRef<Record<string, boolean>>({});
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendingFor = useRef(new Set<string>());
  const saveFor = useRef<string | null>(null);
  const tackleBusy = useRef(false);
  const whoRef = useRef<string | null>(null);
  whoRef.current = who;

  // (2026-12-03, VirtualReality: a report counted twice) fresh cards from another tab come with the pending list of the
  // same /me answer (cached by me()); taking the cards without it left a stale list holding reports the cards include
  useEffect(() => {
    if (!cardsHint) return;
    setCards(cardsHint);
    cachedMe().then((c) => { if (c) setPending(c.pending || []); }).catch(() => {});
  }, [cardsHint]);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  useEffect(() => {
    (async () => {
      const cached = await cachedMe();
      if (cached && !cards) { setCards(cached.cards); setPending(cached.pending); }
      lastMe.current = Date.now();
      const out = await me();
      if (out.unpaired) setUnpaired(true);
      if (out.cards) { setCards(out.cards); setPending(out.pending || []); setUnpaired(false); }
      setWho((w) => w || (out.cards || cached?.cards || [])[0]?.name || null);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // (2026-12-03, Hurami) this screen asked xiforever.com once, at its first showing, so gil spent in Craftzilla
  // afterwards never came off here: ask again each time it comes up (at most every 20 s) and once a minute while it shows
  useEffect(() => {
    if (!active) return;
    const ask = async () => {
      if (Date.now() - lastMe.current < 20000) return;
      lastMe.current = Date.now();
      const out = await me().catch(() => ({} as any));
      if (out.cards) { setCards(out.cards); setPending(out.pending || []); }
    };
    ask();
    const t = setInterval(ask, 60000);
    return () => clearInterval(t);
  }, [active]);

  // this character's saved fishing (per character, on this phone)
  useEffect(() => {
    saveFor.current = null;
    setLoadedFor(null);
    setSending('');
    if (!who) return;
    let cancelled = false;
    (async () => {
      const s = { ...fresh(), ...(await getJSON<Save>('fish.' + who, fresh())) };
      if (cancelled || whoRef.current !== who) return;
      // (2026-12-12) a character that already has a tackle box on xiforever.com (another device of yours) got its
      // starter pack there: this device takes that box instead of a second pack
      if (!s.starter) {
        const box = await tackleGet(who).catch(() => ({} as any));
        if (cancelled || whoRef.current !== who) return;
        if (box.ok && box.exists) s.starter = true;
      }
      if (!s.starter) {
        Object.entries(E.STARTER).forEach(([id, n]) => { s.bait[id] = (s.bait[id] || 0) + n; });
        s.starter = true;
        say(`Welcome, ${who}! The guild sent you a starter pack: ${E.STARTER[17396]} Little Worms and ${E.STARTER[16998]} Balls of Insect Paste.`, 'info');
      }
      setSave(s);
      setView(s.zone ? 'spot' : 'where');
      setJSON('fish.' + who, s);
      saveRef.current = s;
      saveFor.current = who;
      setLoadedFor(who);
    })();
    return () => { cancelled = true; };
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = cards?.find((c) => c.name === who) || null;
  const update = (fn: (s: Save) => void) => {
    if (!who || whoRef.current !== who || saveFor.current !== who) return;
    const s: Save = JSON.parse(JSON.stringify(saveRef.current));
    fn(s);
    saveRef.current = s;
    setSave(s);
    if (who) setJSON('fish.' + who, s);
  };
  const say = (text: string, kind?: Line['kind']) => setLines((l) => [...l.slice(-40), { id: ++lineId.current, text, kind }]);

  // ------------------------------------------------------------------ what the character has right now
  const rank = card?.fishing.rank || 0;
  const cap = (rank + 1) * 100;
  // (2026-12-03, VirtualReality) each report counts once: the pending list without repeats, and the outbox only while
  // xiforever.com doesn't list it yet. The shown skill is the card's plus what is on its way, never a remembered high
  // (save.skillHigh kept an inflated total for good).
  const pendingFor = pending.filter((p, i) => p.char === who && pending.findIndex((q) => q.id === p.id) === i);
  const outbox = save.outbox && !pendingFor.some((p) => p.id === save.outbox!.id) ? save.outbox : null;
  const skill = card ? Math.min(cap, Math.round(card.fishing.skill * 10) + pendingFor.reduce((n, p) => n + p.skill, 0)
    + save.unsent.skill + (outbox?.skill || 0)) : 0;
  // (2026-12-07, Quaiton) gil from Craftzilla sales on their way (sent, not yet at a PLAY) counts too
  const gil = card ? Math.max(0, card.gil + pendingFor.reduce((n, p) => n + (p.craft?.earned || 0), 0) - pendingFor.reduce((n, p) => n + p.gil, 0)
    - save.unsent.gil - (outbox?.gil || 0) - craftGil) : 0;
  const listedIds = pendingFor.map((p) => p.id).join(',');
  useEffect(() => {
    if (!active || !who) { setCraftGil(0); return; }
    let gone = false;
    const look = () => spentElsewhere('craft', who, new Set(listedIds.split(','))).then((g) => { if (!gone) setCraftGil(g); }).catch(() => {});
    look();
    const t = setInterval(look, 5000);          // auto-craft keeps spending while this tab shows
    return () => { gone = true; clearInterval(t); };
  }, [active, who, listedIds]);
  const rods = useMemo(() => E.rodsFor((card?.fishing.rods || []).map((r) => r.id)), [card]);
  const equipped = (slot: number) => card?.equip.find((e) => e.slot === slot)?.id;      // the game's Range / Ammo slots
  const rod = rods.find((r) => r.id === save.rod) || rods.find((r) => r.id === equipped(2)) || rods[0];
  const baitList = useMemo(() => {
    const out: { key: string; bait: E.Bait; qty: number; own: boolean }[] = [];
    Object.entries(save.bait).forEach(([id, q]) => { const b = E.BAIT[id]; if (b && q > 0) out.push({ key: 'p' + id, bait: b, qty: q, own: false }); });
    (card?.fishing.bait || []).forEach((b) => {
      const bait = E.BAIT[String(b.id)];
      const left = b.qty - (save.ownedUsed[String(b.id)] || 0);
      if (bait && left > 0) out.push({ key: 'o' + b.id, bait, qty: left, own: true });
    });
    return out;
  }, [save, card]);
  const baitSel = baitList.find((b) => b.key === save.baitPick) || baitList.find((b) => b.own && b.bait.id === equipped(3))
    || baitList[0] || null;
  // (2026-11-27, Hurami: the app kept showing an old rod and bait) the rod and bait the character wears in game win
  // whenever they change there (a new card from the launcher): an earlier pick in the app is dropped then
  const gearKey = card ? `${equipped(2) || 0}:${equipped(3) || 0}` : '';
  useEffect(() => {
    if (!who || !card || loadedFor !== who || gearKey === (saveRef.current.seenGear || '')) return;
    update((s) => {
      s.seenGear = gearKey;
      const r = equipped(2), b = equipped(3);
      if (r && rods.some((x) => x.id === r)) s.rod = r;
      if (b && (card.fishing.bait || []).some((x) => x.id === b)) s.baitPick = 'o' + b;
    });
  }, [who, gearKey, loadedFor]); // eslint-disable-line react-hooks/exhaustive-deps
  const zone = E.ZONES.find((z) => z.id === save.zone) || null;
  const spot = zone?.spots.find((s) => s.id === save.spot) || zone?.spots[0] || null;

  // ------------------------------------------------------------------ sending catches to the character
  const flush = useCallback(async () => {
    const current = () => whoRef.current === who && saveFor.current === who;
    if (!who || !current() || sendingFor.current.has(who)) return;
    sendingFor.current.add(who);
    try {
      // Drain an old outbox first, then the catches that accumulated behind it.
      for (let pass = 0; pass < 2 && current(); pass++) {
        const s = saveRef.current;
        const u = s.unsent;
        const hasNew = Object.keys(u.catches).length || u.skill || u.gil || u.gilFound || Object.keys(s.ownedUsed).length;
        if (!s.outbox && !hasNew) return;
        if (!s.outbox) {
          update((d) => {
            d.outbox = {
              id: newId(), char: who,
              catches: Object.entries(d.unsent.catches).map(([id, n]) => ({ item: Number(id), count: n, name: E.FISH[id]?.name || '' })),
              skill: d.unsent.skill, gil: d.unsent.gil, gilFound: d.unsent.gilFound,
              bait: Object.entries(d.ownedUsed).map(([id, n]) => ({ item: Number(id), count: n })),
            };
            d.unsent = { catches: {}, skill: 0, gil: 0, gilFound: 0 };
            d.ownedUsed = {};
          });
        }
        const out = saveRef.current.outbox;
        if (!out || out.char !== who) return;
        setSending('Sending to your character...');
        const res = await sendReport(out);
        if (!current() || saveRef.current.outbox?.id !== out.id) return;
        if (!res.ok) {
          setSending(res.offline ? 'Offline. Your catches will be sent later.' : res.error || 'Not sent yet.');
          return;
        }
        let queued = true;
        if (res.again) {
          // The service says "again" for both pending and already imported IDs.
          const snapshot = await me();
          if (!current() || saveRef.current.outbox?.id !== out.id) return;
          if (!snapshot.cards || !Array.isArray(snapshot.pending)) {
            setSending('Report received. Use Send now to recheck delivery when the armory is available.');
            return;
          }
          queued = snapshot.pending.some(p => p.char === who && p.id === out.id);
          setCards(snapshot.cards);
          setPending(snapshot.pending);
        } else {
          setPending((p) => p.some((x) => x.id === out.id) ? p
            : [...p, { id: out.id, char: out.char, made: Date.now() / 1000, count: out.catches.reduce((n, c) => n + c.count, 0), skill: out.skill, gil: out.gil }]);
        }
        update((d) => { d.outbox = null; });
        setSending(queued ? 'Sent. Delivery is queued until your world starts.' : 'Your world already took this report.');
      }
    } finally {
      sendingFor.current.delete(who);
    }
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------------ the tackle box, shared between your devices
  // (2026-12-12, Hasuko) what was bought or used here goes to xiforever.com, and its answer is the stock (fishing/tackle.ts).
  // No answer (offline, an older xiforever.com, not paired): nothing changes here, and it is tried again later.
  const syncTackle = useCallback(async () => {
    if (!who || tackleBusy.current || whoRef.current !== who || saveFor.current !== who) return;
    tackleBusy.current = true;
    try {
      const s0 = saveRef.current;
      let out = s0.tackleOut || null;
      if (!out) {
        const delta = TK.unsent(s0.bait, s0.tackleBase || {}, null);
        // (a device's first time: it brings the stock it has, even when that is nothing, so the box exists)
        if (Object.keys(delta).length || !s0.tackleBase) {
          out = { id: newId(), delta };
          const sent = out;
          update((d) => { d.tackleOut = sent; });
        }
      }
      const res = out ? await tackleChange(who, out.id, out.delta) : await tackleGet(who);
      if (!res.ok || !res.bait || whoRef.current !== who) return;
      const hub = res.bait;
      const answered = out;
      update((d) => {
        d.bait = TK.afterAnswer(d.bait, d.tackleBase || {}, answered ? answered.delta : null, hub);
        d.tackleBase = hub;
        d.tackleOut = null;
      });
    } finally {
      tackleBusy.current = false;
    }
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active || !who || loadedFor !== who) return;
    syncTackle();
    const t = setInterval(syncTackle, 60000);
    return () => clearInterval(t);
  }, [active, who, loadedFor, syncTackle]);

  const soon = () => {
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => { flush(); syncTackle(); }, 15000);
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') { flush(); syncTackle(); } });
    const t = setInterval(flush, 120000);
    return () => { sub.remove(); clearInterval(t); };
  }, [flush, syncTackle]);

  // ------------------------------------------------------------------ the auto-fisher
  // What the loop needs, as it is now (the loop runs in timers across renders).
  const live = useRef({ spot, rod, bait: baitSel, skill, rank, cap, city: !!zone?.city, rate: card?.fishing.rate ?? 1 });
  live.current = { spot, rod, bait: baitSel, skill, rank, cap, city: !!zone?.city, rate: card?.fishing.rate ?? 1 };
  // (2026-12-04) the skill the bite, the fight and "too big" use: the real level plus fishing gear (skill-ups stay real)
  const gearRef = useRef(0);
  gearRef.current = gear.fish;
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  };
  const quiet = () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    if (fightTimer.current) clearInterval(fightTimer.current);
    fightTimer.current = null;
  };
  useEffect(() => quiet, []);                       // leaving the screen stops the timers (save.auto stays on: catch-up)

  const startAuto = () => {
    if (!spot || !rod || !baitSel || autoRef.current) return;
    autoRef.current = true;
    setAuto(true);
    setSession({ casts: 0, caught: 0 });
    update((d) => { d.auto = { on: true, at: Date.now() }; });
    say(`${who} starts fishing (${baitSel.bait.name}, ${rod.name}).`, 'info');
    castOnce();
  };
  const clearScene = () => {
    setShow(null);
    setLandedFish(null);
    setPhase('idle');
    setStatus({ text: '' });
  };
  const stopAuto = (why?: string) => {
    autoRef.current = false;
    setAuto(false);
    quiet();
    clearScene();
    update((d) => { d.auto = null; });
    if (why) say(why, 'info');
    flush();
  };

  const castOnce = () => {
    if (!autoRef.current) return;
    const L = live.current;
    if (!L.spot || !L.rod) return stopAuto('Pick a fishing spot first.');
    if (!L.bait) return stopAuto('Out of bait: fishing stops. Visit the Tackle Shop or pick other bait.');
    const s = saveRef.current;
    if (E.wornOut(E.fatigueNow(s.daily).count)) {
      return stopAuto(`${who} is worn out from fishing (${E.DAILY_CATCHES} catches). Rested in ${E.restText(s.daily)}.`);
    }
    const r = E.autoCast(L.spot, L.bait.bait, Math.floor(L.skill / 10) + gearRef.current, L.rod);
    const wait = E.waitSeconds();
    update((d) => { if (d.auto) d.auto.at = Date.now(); });
    setSession((x) => ({ ...x, casts: x.casts + 1 }));
    setPhase('cast');
    setStatus({ text: 'Casting...' });
    sfx('cast', 0.6);
    later(() => { setPhase('wait'); setStatus({ text: 'Waiting for a bite...' }); }, 800);
    later(() => {
      if (r.kind === 'nothing') {
        say("You didn't catch anything.", 'bad');
        setPhase('lost');
        setStatus({ text: 'Nothing bit. Casting again...' });
        later(() => { setPhase('idle'); next(); }, 1500);
        return;
      }
      useBait();
      const crit = r.kind === 'caught' && r.critical;
      Vibration.vibrate(crit ? [0, 60, 60, 60] : 60);
      sfx(crit ? 'gold' : 'bite', 0.7);
      say(crit ? 'Your keen senses tell you: this one is hooked fast!' : r.fish.item ? 'Something heavy and lifeless pulls at your line...'
        : r.fish.large ? 'Something clamps onto your line ferociously!' : 'Something caught the hook!', crit ? 'good' : undefined);
      setBite({ id: r.fish.id, critical: crit, large: r.fish.large, item: r.fish.item });
      setPhase('bite');
      setStatus({ text: 'Something bit!' });
      later(() => playFight(r), 900);
    }, (E.CAST_SECONDS + wait) * 1000);
  };
  const next = () => later(castOnce, 700);

  /** Plays out a fight whose end is already known: the arrows, the reel, the fish tiring (or not). */
  const playFight = (r: Exclude<E.AutoResult, { kind: 'nothing' }>) => {
    const L = live.current;
    const pulls = r.kind === 'caught' || r.tired;                 // the fish tires (a too-big one still gets off at the end)
    const p = E.fightParams(r.fish, L.rod!, Math.floor(L.skill / 10) + gearRef.current, r.kind === 'caught' && r.critical);
    const started = Date.now();
    let arrowAt = started + p.every * 1000;
    let answerAt = 0;
    let dir: 'L' | 'R' | null = null;
    setPhase('fight');
    setStatus({ text: 'Fighting...', fish: r.fish.item ? 'something heavy' : 'a fish' });
    fightTimer.current = setInterval(() => {
      const now = Date.now();
      const t = (now - started) / 1000;
      const u = Math.min(1, t / r.seconds);
      const stamina = pulls ? Math.max(0, 100 * (1 - u) + 8 * Math.sin(t * 2.3) * (1 - u))
        : Math.max(25, 100 - 55 * Math.sin(Math.min(1, u * 1.4) * Math.PI / 2) + 10 * Math.sin(t * 1.7));
      if (!dir && now >= arrowAt) { dir = Math.random() < 0.5 ? 'L' : 'R'; answerAt = now + E.rand(E.AUTO_REACT[0], E.AUTO_REACT[1]) * 1000; }
      if (dir && now >= answerAt) {
        if (Math.random() < E.AUTO_ACCURACY) { setHitTick((n) => n + 1); sfx('reel', 0.25); } else setMissTick((n) => n + 1);
        dir = null;
        arrowAt = now + p.every * 1000;
      }
      setShow({ fish: r.fish, stamina, arrow: dir, started, seconds: r.seconds, won: pulls });
      if (t >= r.seconds) {
        if (fightTimer.current) clearInterval(fightTimer.current);
        fightTimer.current = null;
        finish(r);
      }
    }, 100);
  };

  const finish = (r: Exclude<E.AutoResult, { kind: 'nothing' }>) => {
    setShow(null);
    if (r.kind === 'lost') {
      say(`You lost your catch: ${r.why}.`, 'bad');
      sfx('lost', 0.6);
      setPhase('lost');
      setStatus({ text: 'It got away. Casting again...' });
      later(() => { setPhase('idle'); next(); }, 1500);
      return;
    }
    const size = landed(r.fish);
    setLandedFish({ id: r.fish.id, name: r.fish.id === E.GIL_ITEM ? 'Gil!' : r.fish.name, size, item: r.fish.item, large: r.fish.large });
    setSession((x) => ({ ...x, caught: x.caught + 1 }));
    setPhase('caught');
    setStatus({ text: 'Caught!' });
    sfx('catch', 0.7);
    later(() => { setLandedFish(null); setPhase('idle'); next(); }, E.AFTER_SECONDS * 1000 + 600);
  };

  const useBait = () => {
    const b = live.current.bait;
    if (!b || b.bait.lure) return;
    const id = String(b.bait.id);
    update((d) => {
      if (b.own) d.ownedUsed[id] = (d.ownedUsed[id] || 0) + 1;
      else d.bait[id] = Math.max(0, (d.bait[id] || 0) - 1);
    });
  };

  const landed = (fish: E.Fish): number => {
    const L = live.current;
    const size = E.sizeOf(fish);
    if (fish.id === E.GIL_ITEM) {
      const g = E.randInt(10, 120);
      say(`You fished up ${g} gil!`, 'good');
      update((d) => { d.unsent.gilFound += g; d.total += 1; });
    } else {
      say(`You caught ${/^[AEIOU]/.test(fish.name) ? 'an' : 'a'} ${fish.name}!${size ? ` (${E.ilmsText(size)})` : ''}`, 'good');
      const mode = E.isJunk(fish.id) ? saveRef.current.junk || 'send' : 'send';
      if (mode === 'toss') say(`You toss the ${fish.name} back into the water.`, 'info');
      if (mode === 'repurpose') {
        const r = E.repurpose(saveRef.current.junkCount || 0, 1);
        const tenths = Math.min(r.tenths, Math.max(0, L.cap - L.skill));
        if (r.tenths) say(`${E.JUNK_PER_TENTH} pieces of junk repurposed: your fishing skill rises ${(tenths / 10).toFixed(1)} points.`, 'skill');
        update((d) => { d.junkCount = r.counter; if (tenths) { d.unsent.skill += tenths; d.skillHigh = Math.max(d.skillHigh, L.skill + tenths); } });
      }
      update((d) => {
        if (mode === 'send') d.unsent.catches[String(fish.id)] = (d.unsent.catches[String(fish.id)] || 0) + 1;
        const l = d.log[String(fish.id)] || { count: 0, best: 0 };
        d.log[String(fish.id)] = { count: l.count + 1, best: Math.max(l.best, size) };
        d.total += 1;
        d.daily = E.addCatch(d.daily);
      });
    }
    const gain = Math.min(E.skillUp(fish.skill, L.skill, L.rank, L.city, L.rate), L.cap - L.skill);
    if (gain > 0) {
      const now = L.skill + gain;
      setTimeout(() => sfx('skill'), 900);
      say(`Your fishing skill rises ${(gain / 10).toFixed(1)} points.${Math.floor(now / 10) > Math.floor(L.skill / 10) ? ` Fishing skill reaches level ${Math.floor(now / 10)}!` : ''}`, 'skill');
      update((d) => { d.unsent.skill += gain; d.skillHigh = Math.max(d.skillHigh, now); });
    } else if (L.skill >= L.cap && fish.skill > Math.floor(L.skill / 10)) {
      // at the top rank nothing can be done about it: said once, not after every catch
      if (L.rank < TOP_RANK || !topSaid.current) say(capLine('Fishing', L.rank), 'info');
      topSaid.current = L.rank >= TOP_RANK;
    }
    soon();
    return size;
  };

  // ------------------------------------------------------------------ while the app was closed
  // The auto-fisher was on when the app closed (or the phone slept): the time since is fished out now, cast by cast
  // with the same rules, as long as the bait lasts, up to CATCHUP_HOURS and the daily limit. Then it carries on.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setResume((n) => n + 1); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!who || !card || !spot || !rod || loadedFor !== who) return;
    const s = saveRef.current;
    if (!s.auto?.on) return;
    const away = (Date.now() - s.auto.at) / 1000;
    if (away < 60) {
      if (!autoRef.current && view === 'spot' && !checked.current[who]) { checked.current[who] = true; resumeLive(); }
      return;
    }
    checked.current[who] = true;
    quiet();
    clearScene(); // The old fight and result timers were cancelled. Never display them over the resumed cast.
    catchUp(Math.min(away, E.CATCHUP_HOURS * 3600));
  }, [who, card, spot, rod, resume, loadedFor]); // eslint-disable-line react-hooks/exhaustive-deps

  const resumeLive = () => {
    if (!live.current.bait) return;
    autoRef.current = true;
    setAuto(true);
    setSession({ casts: 0, caught: 0 });
    later(castOnce, 1200);
  };

  const catchUp = (seconds: number) => {
    const L = live.current;
    if (!L.spot || !L.rod) return;
    const b = L.bait;
    const s0 = saveRef.current;
    const startMs = Date.now() - seconds * 1000;        // the catch-up replays the time away, from when it began
    let fat: E.Fatigue = s0.daily;
    let skillT = L.skill;
    let left = b ? (b.bait.lure ? Infinity : b.qty) : 0;
    let t = 0;
    let casts = 0;
    let used = 0;
    let gained = 0;
    let gil = 0;
    let why = '';
    const got: Record<string, { n: number; best: number }> = {};
    while (t < seconds) {
      if (!b || left <= 0) { why = 'the bait ran out'; break; }
      if (E.wornOut(E.fatigueNow(fat, startMs + t * 1000).count)) {
        // worn out: rest until the stretch ends, then fish on if the time away goes that far
        const end = E.fatigueEnds(fat, startMs + t * 1000);
        if ((end - startMs) / 1000 >= seconds) { why = `${who} got worn out (${E.DAILY_CATCHES} catches; rested in ${E.restText(fat)})`; break; }
        t = (end - startMs) / 1000;
        continue;
      }
      const r = E.autoCast(L.spot, b.bait, Math.floor(skillT / 10) + gearRef.current, L.rod);
      t += E.castSeconds(r);
      if (t > seconds) break;
      casts++;
      if (r.kind === 'nothing') continue;
      if (!b.bait.lure) { left--; used++; }
      if (r.kind !== 'caught') continue;
      fat = E.addCatch(fat, startMs + t * 1000);
      if (r.fish.id === E.GIL_ITEM) { gil += E.randInt(10, 120); continue; }
      const size = E.sizeOf(r.fish);
      const g = got[String(r.fish.id)] || { n: 0, best: 0 };
      got[String(r.fish.id)] = { n: g.n + 1, best: Math.max(g.best, size) };
      const up = Math.min(E.skillUp(r.fish.skill, skillT, L.rank, L.city, L.rate), L.cap - skillT);
      if (up > 0) { skillT += up; gained += up; }
    }
    const caught = Object.values(got).reduce((n, g) => n + g.n, 0);
    // (2026-11-29) junk while away: thrown back or repurposed as this player chose
    const mode: E.JunkMode = saveRef.current.junk || 'send';
    const junkN = mode === 'send' ? 0 : Object.entries(got).reduce((n, [id, g]) => n + (E.isJunk(Number(id)) ? g.n : 0), 0);
    const rep = mode === 'repurpose' ? E.repurpose(saveRef.current.junkCount || 0, junkN) : null;
    const repTenths = rep ? Math.min(rep.tenths, Math.max(0, L.cap - skillT)) : 0;
    update((d) => {
      if (rep) { d.junkCount = rep.counter; d.unsent.skill += repTenths; d.skillHigh = Math.max(d.skillHigh, skillT + repTenths); }
      Object.entries(got).forEach(([id, g]) => {
        if (mode === 'send' || !E.isJunk(Number(id))) d.unsent.catches[id] = (d.unsent.catches[id] || 0) + g.n;
        const l = d.log[id] || { count: 0, best: 0 };
        d.log[id] = { count: l.count + g.n, best: Math.max(l.best, g.best) };
      });
      d.total += caught + (gil ? 1 : 0);
      d.unsent.gilFound += gil;
      d.unsent.skill += gained;
      d.skillHigh = Math.max(d.skillHigh, skillT);
      d.daily = fat;
      if (b && used) {
        const id = String(b.bait.id);
        if (b.own) d.ownedUsed[id] = (d.ownedUsed[id] || 0) + used;
        else d.bait[id] = Math.max(0, (d.bait[id] || 0) - used);
      }
      d.auto = why ? null : { on: true, at: Date.now() };
    });
    const mins = Math.round(seconds / 60);
    const list = Object.entries(got).sort((a, b) => b[1].n - a[1].n).map(([id, g]) => `${g.n} ${E.FISH[id]?.name || '?'}`).join(', ');
    say(`While you were away (${mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`}), ${who} cast ${casts} times`
      + ` and caught ${caught}${list ? `: ${list}` : ''}${gil ? `, plus ${gil} gil` : ''}.`, caught ? 'good' : 'info');
    if (gained) say(`Fishing skill rose ${(gained / 10).toFixed(1)} points while you were away.`, 'skill');
    if (junkN) say(mode === 'toss' ? `${junkN} pieces of junk were thrown back.`
      : `${junkN} pieces of junk were repurposed${repTenths ? `: fishing skill +${(repTenths / 10).toFixed(1)}` : ''}.`, repTenths ? 'skill' : 'info');
    if (why) { say(`Fishing stopped: ${why}.`, 'info'); autoRef.current = false; setAuto(false); }
    else if (view === 'spot') resumeLive();
    soon();
  };

  // ------------------------------------------------------------------ screens
  if (unpaired && !cards?.length) {
    return <ScrollView contentContainerStyle={st.wrap}><PairBox onPaired={async () => { const o = await me(); if (o.cards) { setCards(o.cards); setWho(o.cards[0]?.name || null); setUnpaired(false); } }} /></ScrollView>;
  }
  if (!cards || !cards.length || !card) {
    return (
      <View style={st.wrap}>
        <Win title="Portable Fishing">
          <T style={st.p}>Fishing needs one of your characters. Press <T style={{ fontFamily: F.bold }}>SYNC NOW</T> on the launcher's Characters page, then open Me and pull down.</T>
          <Btn small label="Go to Me" onPress={goMe} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Win>
      </View>
    );
  }

  const head = (
    <View style={st.head}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
        {cards.map((c) => (
          <Pressable key={c.name} onPress={() => { if (c.name !== who) { if (autoRef.current) stopAuto(); setWho(c.name); } }}
            style={[st.chip, c.name === who && st.chipOn]}>
            <Image source={faceOf(c.race, c.face)} style={st.chipFace} />
            <T style={[st.chipName, c.name === who && { color: C.chipOnText }]}>{c.name}</T>
          </Pressable>
        ))}
      </ScrollView>
      <View style={st.stats}>
        <Stat label="Fishing" value={`${(skill / 10).toFixed(1)}`} sub={`cap ${cap / 10} · ${RANKS[rank]}${gear.fish ? ` · +${gear.fish} gear` : ''}`} />
        <Stat label="Gil" value={gil.toLocaleString()} />
        <Stat label="Caught" value={String(save.total)} sub={sending ? '' : undefined} />
      </View>
      {sending ? <T style={st.sending}>{sending}</T> : null}
    </View>
  );

  if (view === 'where') {
    const regions = E.regions();
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        {head}
        <Win title={region || 'Where to fish?'}
          right={region ? <Btn small label="‹ Regions" onPress={() => setRegion(null)} style={st.headBtn} /> : null}>
          <Pane>
            {!region ? regions.map((r) => {
              const places = E.ZONES.filter((z) => z.region === r);
              return (
                <Pressable key={r} onPress={() => setRegion(r)} accessibilityRole="button"
                  accessibilityLabel={`${r}, ${places.length} places`} style={({ pressed }) => [st.row, st.place, pressed && st.rowOn]}>
                  <LakePreview id={places[0].id} />
                  <View style={st.details}>
                    <T style={st.placeName}>{r}</T>
                    <T style={st.rowSub}>{places.length} places</T>
                  </View>
                  <T style={st.chevron}>›</T>
                </Pressable>
              );
            }) : E.ZONES.filter((z) => z.region === region).map((z) => (
              <View key={z.id}>
                {z.spots.length > 1 && (
                  <View style={[st.row, st.place, st.zoneHead]}>
                    <LakePreview id={z.id} />
                    <View style={st.details}>
                      <T accessibilityRole="header" style={st.placeName}>{z.name}</T>
                      <T style={st.rowSub}>{z.city ? 'Town · ' : ''}{z.spots.length} spots</T>
                    </View>
                  </View>
                )}
                {z.spots.map((s) => {
                  const seen = s.pool.filter(([fid]) => save.log[String(fid)]).length;
                  const lo = Math.min(...s.pool.map(([fid]) => E.FISH[String(fid)]?.skill ?? 999));
                  const hi = Math.max(...s.pool.map(([fid]) => E.FISH[String(fid)]?.skill ?? 0));
                  const single = z.spots.length === 1;
                  return (
                    <Pressable key={s.id} onPress={() => { update((d) => { d.zone = z.id; d.spot = s.id; }); setView('spot'); flush(); }}
                      accessibilityRole="button" accessibilityState={{ selected: save.zone === z.id && save.spot === s.id }}
                      accessibilityLabel={`${z.name}, ${s.name}, ${seen} of ${s.pool.length} known, levels ${lo} to ${hi}`}
                      style={({ pressed }) => [st.row, st.place, !single && st.subPlace, pressed && st.rowOn]}>
                      {single && <LakePreview id={z.id} />}
                      <View style={st.details}>
                        <T style={st.placeName}>{single ? z.name : s.name}</T>
                        <T style={st.rowSub}>{single ? `${z.city ? 'Town · ' : ''}${s.name} · ` : ''}{seen}/{s.pool.length} known · Lv. {lo}–{hi}</T>
                      </View>
                      <T style={st.chevron}>›</T>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Pane>
        </Win>
      </ScrollView>
    );
  }

  if (view === 'shop') {
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        {head}
        <Win title="Tackle Shop" right={<Btn small label="‹ Back" onPress={() => setView(save.zone ? 'spot' : 'where')} style={st.headBtn} />}>
          <T style={st.p}>Paid with {who}'s gil when your world starts. Bait bought here stays in the app on all your devices. Lures are never used up.</T>
          <Pane>
            {Object.entries(E.SHOP).map(([id, price]) => {
              const b = E.BAIT[id];
              if (!b) return null;
              const have = save.bait[id] || 0;
              const buy = (n: number) => {
                if (gil < price * n) { say(`Not enough gil for ${n} ${b.name}.`, 'bad'); return; }
                update((d) => { d.bait[id] = (d.bait[id] || 0) + n; d.unsent.gil += price * n; });
                say(`Bought ${n} ${b.name} for ${price * n} gil.`, 'info');
                soon();
              };
              return (
                <View key={id} style={st.row}>
                  <View style={{ flex: 1 }}>
                    <T style={st.rowText}>{b.name}{b.lure ? ' (lure)' : ''}</T>
                    <T style={st.rowSub}>{price} gil{have ? ` · you have ${b.lure ? 'it' : have}` : ''}</T>
                  </View>
                  {b.lure ? (have ? null : <Btn small label="Buy" onPress={() => buy(1)} />) : (
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Btn small label="1" onPress={() => buy(1)} />
                      <Btn small label="12" onPress={() => buy(12)} />
                    </View>
                  )}
                </View>
              );
            })}
          </Pane>
        </Win>
      </ScrollView>
    );
  }

  if (view === 'log') {
    const entries = Object.entries(save.log).map(([id, v]) => ({ f: E.FISH[id], ...v })).filter((e) => e.f).sort((a, b) => a.f.skill - b.f.skill);
    const total = Object.keys(E.FISH).length;
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        {head}
        <Win title={`${who}'s Fish Log`} right={<Btn small label="‹ Back" onPress={() => setView(save.zone ? 'spot' : 'where')} style={st.headBtn} />}>
          <T style={st.p}>{entries.length} of {total} catches found</T>
          <View style={st.progress}>
            <View style={{ backgroundColor: C.accent, width: `${100 * entries.length / total}%`, height: '100%' }} />
          </View>
          <Pane>
            {entries.length ? entries.map((e) => (
              <View key={e.f.id} style={[st.row, st.place]} accessible>
                <View style={st.portrait}>
                  <Swimmer fishId={e.f.id} x={29} y={18} w={54} h={27} flip={false} P={1} cycle={0} />
                </View>
                <View style={st.details}>
                  <T style={st.catchName}>{e.f.name}</T>
                  <T style={st.rowSub}>Lv. {e.f.skill}{e.best ? <T style={st.best}> · Best {e.best} ilms</T> : null}</T>
                </View>
                <T style={st.quantity}>×{e.count}</T>
              </View>
            )) : <T style={[st.p, { padding: 8 }]}>Nothing yet. Go catch something!</T>}
          </Pane>
        </Win>
      </ScrollView>
    );
  }

  // ------------------------------------------------------------------ at the water
  const today = E.fatigueNow(save.daily).count;
  const rest = today ? E.restText(save.daily) : '';
  const leave = (to: 'where' | 'shop' | 'log') => { if (autoRef.current) stopAuto(); flush(); setView(to); };
  const rodOwned = (card.fishing.rods || []).length > 0;
  const onLine = phase === 'bite' || phase === 'fight';
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      {head}
      <Win title="" bodyStyle={{ padding: 0 }}>
        <FishingStation pool={spot?.pool} active={visualsActive} phase={phase} arrow={show?.arrow ?? null} hitTick={hitTick} missTick={missTick}
          stamina={show?.stamina ?? 100} zoneId={zone?.id} fishId={show?.fish.id ?? landedFish?.id ?? (onLine ? bite.id : undefined)}
          critical={onLine && bite.critical}
          large={show?.fish.large ?? landedFish?.large ?? (onLine && bite.large)}
          isItem={show?.fish.item ?? landedFish?.item ?? (onLine && bite.item)}
          catchName={landedFish?.name} catchSize={landedFish?.size}
          zoneName={zone?.name ?? ''} spotName={`${spot?.name ?? ''}${zone?.city ? ' · town' : ''}`}
          auto={auto} casts={session.casts} caught={session.caught}
          status={auto ? (status.text || 'Fishing...') : !baitSel ? 'Choose bait' : E.wornOut(today) ? 'Resting' : 'Ready to fish'}
          limitText={E.DAILY_CATCHES > 0 ? `${today}/${E.DAILY_CATCHES} catches${rest ? ` (resets in ${rest})` : ''}` : undefined}
          disabled={!auto && (!baitSel || E.wornOut(today))}
          onToggle={() => (auto ? stopAuto(`${who} stops fishing.`) : startAuto())} />
        <View style={{ padding: 10 }}>
          <View>
            <View style={st.gear}>
              <GearSlot label="Range" id={rod?.id} base={base} name={rod ? rod.name + (rodOwned ? '' : ' (loaned)') : '-'}
                open={pick === 'rod'} locked={auto} onPress={() => setPick(pick === 'rod' ? null : 'rod')} />
              <GearSlot label="Ammo" id={baitSel?.bait.id} base={base} locked={auto} open={pick === 'bait'}
                name={baitSel ? baitSel.bait.name : 'No bait'} sub={baitSel ? (baitSel.bait.lure ? 'lure' : `x${baitSel.qty}${baitSel.own ? '' : ' (phone)'}`) : 'Tackle Shop'}
                onPress={() => setPick(pick === 'bait' ? null : 'bait')} />
            </View>
            {pick === 'rod' && !auto ? (
              <View style={st.pickList}>
                {rods.map((r) => (
                  <Pressable key={r.id} onPress={() => { update((d) => { d.rod = r.id; }); setPick(null); }}
                    style={({ pressed }) => [st.pickRow, r.id === rod?.id && st.pickOn, pressed && st.rowOn]}>
                    <ItemIcon id={r.id} base={base} size={28} />
                    <T style={st.pickName}>{r.name}</T>
                    <T style={st.rowSub}>{r.large ? 'for big catches' : 'for small catches'}{r.id === equipped(2) ? ' · equipped' : ''}</T>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {pick === 'bait' && !auto ? (
              <View style={st.pickList}>
                {baitList.length ? baitList.map((b) => (
                  <Pressable key={b.key} onPress={() => { update((d) => { d.baitPick = b.key; }); setPick(null); }}
                    style={({ pressed }) => [st.pickRow, b.key === baitSel?.key && st.pickOn, pressed && st.rowOn]}>
                    <ItemIcon id={b.bait.id} base={base} size={28} />
                    <T style={st.pickName}>{b.bait.name}</T>
                    <T style={st.rowSub}>{b.bait.lure ? 'lure' : `x${b.qty}`}{b.own ? (b.bait.id === equipped(3) ? ' · equipped' : ' · bag') : ' · phone'}</T>
                  </Pressable>
                )) : <T style={[st.rowSub, { padding: 8 }]}>No bait left. Visit the Tackle Shop.</T>}
              </View>
            ) : null}
            <ToolGear game="fish" card={card} base={base} crafts={[]} locked={auto} onBonus={setGear} />
          </View>
          <View style={{ marginTop: 8 }}>
            <T style={st.rowSub}>Junk (rusty buckets, subligars...){(save.junk || 'send') === 'repurpose'
              ? `  ·  ${save.junkCount || 0}/${E.JUNK_PER_TENTH} to +0.1 skill` : ''}</T>
            <Seg style={{ marginTop: 4 }} value={save.junk || 'send'} onChange={(m) => update((d) => { d.junk = m; })}
              items={[{ id: 'send', label: 'Keep' }, { id: 'toss', label: 'Throw back' }, { id: 'repurpose', label: 'Repurpose' }]} />
          </View>
        </View>
      </Win>
      <Win title="" style={st.feed} bodyStyle={{ minHeight: 64 }}>
        {lines.slice(-8).map((l) => (
          <T key={l.id} style={[st.feedLine, l.kind === 'good' && { color: C.feedGood, fontFamily: F.semi },
            l.kind === 'bad' && { color: C.feedBad }, l.kind === 'skill' && { color: C.feedSkill, fontFamily: F.bold },
            l.kind === 'info' && { color: C.feedInfo }]}>{l.text}</T>
        ))}
        {!lines.length && <T style={st.feedLine}>Pick a rod and bait, then Start fishing. It keeps fishing until you press Stop, also while the app is closed (up to a week away, while the bait lasts).</T>}
      </Win>
      <View style={st.tools}>
        <Btn small label="Change spot" onPress={() => leave('where')} style={st.tool} />
        <Btn small label="Tackle Shop" onPress={() => leave('shop')} style={st.tool} />
        <Btn small label="Fish Log" onPress={() => leave('log')} style={st.tool} />
        <Btn small label="Send now" onPress={flush} style={st.tool} />
      </View>
    </ScrollView>
  );
}

function LakePreview({ id }: { id: number }) {
  const lake = LAKES[id];
  if (!lake) return null;
  return (
    <View style={st.preview}>
      <Image accessible={false} source={lake.img} style={st.panorama} resizeMode="cover" />
    </View>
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

/** One slot of the fishing gear, like the Profile's equipment pane: the item's icon from the game, its name. */
function GearSlot({ label, id, base, name, sub, open, locked, onPress }: { label: string; id?: number; base: string; name: string;
  sub?: string; open: boolean; locked: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={locked ? undefined : onPress} style={({ pressed }) => [st.slot, open && st.slotOpen, pressed && !locked && st.rowOn]}>
      <ItemIcon id={id} base={base} />
      <View style={{ flex: 1 }}>
        <T style={st.slotName}>{label}</T>
        <T style={st.slotItem} numberOfLines={2}>{name}</T>
        {sub ? <T style={st.slotSub}>{sub}</T> : null}
      </View>
      {!locked ? <T style={st.slotArrow}>{open ? '▲' : '▼'}</T> : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  p: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
  head: { marginBottom: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.chipBg, borderRadius: 16, paddingRight: 12, borderWidth: 1, borderColor: C.chipEdge },
  chipOn: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  chipFace: { width: 30, height: 28, borderRadius: 14 },
  chipName: { fontFamily: F.semi, fontSize: 14, color: C.chipText },
  stats: { flexDirection: 'row', marginTop: 8, backgroundColor: C.statBg, borderWidth: 1, borderColor: C.paneEdge, borderRadius: 10, paddingVertical: 6 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statLabel: { fontSize: 11, color: C.dim },
  statValue: { fontFamily: F.bold, fontSize: 19, color: C.accent },
  statSub: { fontSize: 10.5, color: C.dim },
  sending: { fontSize: 12, color: C.onWall, textShadowColor: C.onWallShadow, textShadowRadius: 3, textAlign: 'center', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.rowLine, gap: 6 },
  rowOn: { backgroundColor: C.rowPressed },
  rowText: { flex: 1, fontFamily: F.semi, fontSize: 14.5, color: C.link },
  rowSub: { fontSize: 12.5, color: C.dim },
  place: { minHeight: 48, gap: 10, paddingVertical: 8 },
  preview: { width: 78, height: 42, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: C.heroEdge },
  panorama: { ...FISH_PIXELS, width: '100%', height: '100%' },
  details: { flex: 1, minWidth: 0, gap: 2 },
  placeName: { fontFamily: F.semi, fontSize: 15, color: C.link },
  chevron: { fontSize: 20, color: C.accent },
  zoneHead: { backgroundColor: C.statBg, borderBottomColor: C.paneEdge },
  subPlace: { marginLeft: 13, borderLeftWidth: 1, borderLeftColor: C.paneEdge },
  progress: { height: 5, marginBottom: 10, backgroundColor: C.line, borderRadius: 3, overflow: 'hidden' },
  portrait: { width: 60, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 4,
    backgroundColor: '#10213A', borderColor: C.heroEdge, borderWidth: 1 },
  catchName: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  best: { color: C.accent, fontFamily: F.semi },
  quantity: { color: C.ink, fontFamily: F.semi, fontSize: 14 },
  label: { fontFamily: F.semi, fontSize: 13, color: C.dim, marginBottom: 4 },
  feed: { marginTop: 10 },
  feedLine: { fontSize: 14, lineHeight: 20 },
  tools: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  tool: { flexBasis: '47%', flexGrow: 1 },
  headBtn: { marginRight: 4 },
  gear: { flexDirection: 'row', gap: 6 },
  slot: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.boxBg, borderWidth: 1, borderColor: C.line, borderRadius: 4, padding: 5 },
  slotOpen: { borderColor: C.accent },
  slotName: { fontSize: 9.5, color: C.dim, letterSpacing: 0.5 },
  slotItem: { fontSize: 12.5, lineHeight: 15, fontFamily: F.semi },
  slotSub: { fontSize: 10.5, color: C.dim },
  slotArrow: { fontSize: 10, color: C.dim },
  pickList: { marginTop: 6, backgroundColor: C.paneBg, borderRadius: 8, overflow: 'hidden' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  pickOn: { backgroundColor: C.rowPressed },
  pickName: { flex: 1, fontFamily: F.semi, fontSize: 13.5, color: C.link },
});
