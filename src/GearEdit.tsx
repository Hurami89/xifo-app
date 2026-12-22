// (2026-12-15) Me > Character and Me > Squad: change the gear of your character and its squad mates from the app
// (Hurami: "could we make it so we could change our equipment in there, for the player character and squadmates").
// Tap a slot, pick a piece (or Take off). Nothing changes here: the change goes to xiforever.com, the launcher passes it to
// the game while the game runs on your PC, and the GAME puts the piece on with its own checks: within a minute when the
// character is logged in, else at its next login. What can be picked is what the game last wrote down (server
// app_gear.lua): for you, the pieces you carry (inventory and wardrobes) that your job and level can wear; for a squad
// mate, the same list as the Squads menu's gear picker.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Btn, C, F, Pane, T } from './ui';
import { GearView, GearWho, gearGet, gearWish, JOBS } from './armory';

const LOOK_EVERY = 20000;      // how often the view is asked for again while the page is open
export const GEAR_SLOT_ORDER = [0, 1, 2, 3, 4, 9, 11, 12, 5, 6, 13, 14, 15, 10, 7, 8];
export const GEAR_SLOT_NAME: Record<number, string> = { 0: 'Main', 1: 'Sub', 2: 'Range', 3: 'Ammo', 4: 'Head', 9: 'Neck', 11: 'Ear',
  12: 'Ear', 5: 'Body', 6: 'Hands', 13: 'Ring', 14: 'Ring', 15: 'Back', 10: 'Waist', 7: 'Legs', 8: 'Feet' };

export type IconFn = (id: number | undefined, size: number) => React.ReactNode;

/** One character's gear view, asked for again every 20 seconds while shown. `view` stays null when xiforever.com does not
 *  offer it (an older site, offline, not paired); `view.char` is null when this character has not been in the game since
 *  the world got app gear changes. */
export function useGear(char: string) {
  const [view, show] = useState<GearView | null>(null);
  const active = useRef<string | null>(null);
  const revision = useRef(0);
  const setView = useCallback((saved: GearView) => {
    if (active.current !== char) return;
    ++revision.current; // ignore a poll started before this Save returned
    show(saved);
  }, [char]);
  const load = useCallback(async () => {
    if (active.current !== char) return;
    const request = ++revision.current;
    const out = await gearGet(char);
    if (request !== revision.current || out.error || out.char === undefined) return;
    show(out);
  }, [char]);
  useEffect(() => {
    active.current = char;
    show(null);
    load();
    const t = setInterval(load, LOOK_EVERY);
    return () => { active.current = null; ++revision.current; clearInterval(t); };
  }, [char, load]);
  return { view, setView, load };
}

/** The character (who 0) or one of its mates (by name) in a gear view. */
export const gearWhoOf = (view: GearView | null, who: number): GearWho | null =>
  view?.char?.who.find((w) => w.who === who) || null;
export const gearMateOf = (view: GearView | null, name: string): GearWho | null =>
  view?.char?.who.find((w) => w.who !== 0 && w.name.toLowerCase() === name.toLowerCase()) || null;

export const gearItemName = (view: GearView | null, id: number): string => view?.items?.[String(id)]?.[1] || `Item ${id}`;
const gearItemLevel = (view: GearView | null, id: number): number => view?.items?.[String(id)]?.[0] || 0;

/** What the slot will hold once the waiting change is done: the item, 0 (taken off), or undefined (nothing waits). */
export const waitingFor = (view: GearView | null, who: number, slot: number): number | undefined => {
  const w = (view?.waiting || []).filter((x) => x.who === who && x.slot === slot);
  return w.length ? w[w.length - 1].item : undefined;
};

/** The line shown after a change was picked. */
export const pickedText = (char: string, who: GearWho, slot: number, itemName: string | null): string => {
  const where = GEAR_SLOT_NAME[slot];
  const what = itemName ? `${itemName} goes on (${where})` : `the ${where} piece comes off`;
  const whose = who.who === 0 ? char : who.name;
  const tail = who.who === 0
    ? `The game does it within a minute if ${char} is logged in, else at ${char}'s next login.`
    : `The game does it within a minute if ${char} is logged in, else at ${char}'s next login; ${who.name} shows it after being called again.`;
  return `${whose}: ${what}. ${tail}`;
};

export function GearGrid({ char, who, view, onView, icon, size = 32 }: {
  char: string; who: GearWho; view: GearView; onView: (v: GearView) => void; icon: IconFn; size?: number;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  // (2026-12-15, Dragus: "change all of it and then hit apply", like the in-game Squads menu) a pick only goes into
  // `draft`; Save sends every drafted slot, one after the other. `sent` keeps showing a sent piece until the game's list
  // shows it worn (or 5 minutes pass), so a change the launcher already took does not seem to vanish in between.
  const [draft, setDraft] = useState<Record<number, number>>({});
  type Sent = { item: number; at: number; wishId: number; lastResult: number };
  const [sent, setSent] = useState<Record<number, Sent>>({});
  useEffect(() => { setDraft({}); setSent({}); setMsg(''); }, [char, who.who, who.name]);
  useEffect(() => {
    setSent((old) => {
      const keep: Record<number, Sent> = {};
      for (const [k, v] of Object.entries(old)) {
        const slot = Number(k);
        if ((who.worn[k] || 0) === v.item || Date.now() - v.at >= 300000) continue;
        // The hub echoes this wish on Save, then removes it on launcher pickup, before the game reports back.
        if (view.waiting?.some(w => w.who === who.who && w.slot === slot && w.id !== v.wishId)) continue;
        // The launcher assigns its own increasing result IDs. A failed attempt from before this retry is irrelevant.
        if (view.results?.some(r => r.who === who.who && r.slot === slot && r.item === v.item &&
          r.id > v.lastResult && !r.ok)) continue;
        keep[slot] = v;
      }
      return keep;
    });
  }, [view, who]);
  const last = (view.results || []).filter((r) => r.who === who.who).slice(-1)[0];
  const drafted = Object.keys(draft).map(Number);

  const pick = (slot: number, item: number) => {
    if (busy) return;
    const worn = who.worn[String(slot)] || 0;
    const now = waitingFor(view, who.who, slot);
    setDraft((d) => {
      const n = { ...d };
      if (item === (now !== undefined ? now : worn)) delete n[slot]; else n[slot] = item;
      return n;
    });
    setMsg('');
    setOpen(null);
  };

  const save = async () => {
    if (busy || !drafted.length) return;
    setBusy(true);
    const bad: string[] = [];
    const ok: string[] = [];
    let lastView: GearView | null = null;
    for (const slot of GEAR_SLOT_ORDER.filter((s) => draft[s] !== undefined)) {
      const item = draft[slot];
      const out = await gearWish(char, who.who, slot, item);
      if (out.error || out.char === undefined) { bad.push(`${GEAR_SLOT_NAME[slot]}: ${out.error || 'not sent'}`); continue; }
      lastView = out;
      ok.push(item ? `${gearItemName(view, item)} (${GEAR_SLOT_NAME[slot]})` : `${GEAR_SLOT_NAME[slot]} off`);
      const wish = out.waiting?.find(w => w.who === who.who && w.slot === slot && w.item === item);
      const lastResult = Math.max(0, ...(out.results || []).map(r => r.id));
      const at = Date.now();
      setSent((x) => {
        const next = { ...x };
        if (wish) next[slot] = { item, at, wishId: wish.id, lastResult };
        else delete next[slot];  // choosing the worn item again cancels a queued change
        return next;
      });
      setDraft((d) => { const n = { ...d }; delete n[slot]; return n; });
    }
    setBusy(false);
    if (lastView) onView(lastView);
    const whose = who.who === 0 ? char : who.name;
    const tail = who.who === 0
      ? `The game does it within a minute if ${char} is logged in, else at ${char}'s next login.`
      : `The game does it within a minute if ${char} is logged in, else at ${char}'s next login; ${who.name} shows it after being called again.`;
    setMsg([ok.length ? `${whose}: ${ok.join(', ')}. ${tail}` : '', bad.length ? `Not sent: ${bad.join('; ')}` : ''].filter(Boolean).join(' '));
  };

  const slotOpen = open !== null ? open : -1;
  const opts = open !== null ? (who.opts[String(open)] || []) : [];
  const wornOpen = open !== null ? who.worn[String(open)] || 0 : 0;
  return (
    <View>
      <View style={st.grid}>
        {GEAR_SLOT_ORDER.map((s) => {
          const worn = who.worn[String(s)] || 0;
          const w = waitingFor(view, who.who, s);
          const d = draft[s];
          const next = d !== undefined ? d : w !== undefined ? w : sent[s]?.item;
          const shown = next !== undefined ? next : worn;
          return (
            <View key={s} style={st.cell}>
              <Pressable onPress={() => setOpen(open === s ? null : s)} accessibilityRole="button"
                accessibilityLabel={`${GEAR_SLOT_NAME[s]}: ${worn ? gearItemName(view, worn) : 'empty'}. Change`}
                style={[st.slot, slotOpen === s && st.slotOn, next !== undefined && st.slotWait, d !== undefined && st.slotDraft]}>
                {icon(shown || undefined, size)}
                <View style={{ flex: 1 }}>
                  <T style={st.slotName}>{GEAR_SLOT_NAME[s]}{d !== undefined ? ' · not saved' : next !== undefined ? ' · waiting' : ''}</T>
                  <T style={[st.slotItem, !shown && st.empty]} numberOfLines={2}>
                    {shown ? gearItemName(view, shown) : next === 0 ? 'Taken off' : '—'}
                  </T>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
      {open !== null && (
        <Pane style={st.pick}>
          <T style={st.pickTitle}>{GEAR_SLOT_NAME[open]} for {who.who === 0 ? char : who.name}
            {who.job ? <T style={st.dim}> · {JOBS[who.job - 1]}{who.level}</T> : null}</T>
          {opts.length ? opts.map((id) => (
            <Pressable key={id} onPress={() => pick(open, id)} disabled={busy} accessibilityRole="button"
              accessibilityLabel={`Wear ${gearItemName(view, id)}`} style={({ pressed }) => [st.opt, pressed && st.optPressed]}>
              {icon(id, 28)}
              <T style={st.optName} numberOfLines={1}>{gearItemName(view, id)}</T>
              {id === wornOpen ? <T style={st.tagWorn}>worn</T> : null}
              {gearItemLevel(view, id) ? <T style={st.lv}>Lv{gearItemLevel(view, id)}</T> : null}
            </Pressable>
          )) : (
            <T style={st.dim}>{who.who === 0
              ? 'Nothing you carry (inventory and wardrobes) fits here for your job and level.'
              : `None of the gear ${who.name} may wear fits here (give it to the squad in the game first).`}</T>
          )}
          <View style={st.pickBtns}>
            {wornOpen ? <Btn small label="Take off" onPress={() => pick(open, 0)} disabled={busy} /> : null}
            <Btn small label="Close" onPress={() => setOpen(null)} />
          </View>
        </Pane>
      )}
      {drafted.length ? (
        <View style={st.saveRow}>
          <T style={st.saveText}>{drafted.length} change{drafted.length === 1 ? '' : 's'} not saved yet.</T>
          <Btn small label="Undo" onPress={() => setDraft({})} disabled={busy} />
          <Btn small label={busy ? 'Sending...' : 'Save'} onPress={save} disabled={busy} />
        </View>
      ) : null}
      {msg ? <T style={st.msg}>{msg}</T> : null}
      {!msg && last ? <T style={[st.msg, !last.ok && st.msgBad]}>Last change: {last.text}</T> : null}
    </View>
  );
}

/** For a character that has not been in the game since gear changes came: how to get them. */
export function GearHint({ char }: { char: string }) {
  return <T style={st.hint}>To change gear here, play {char} once with the newest update while the launcher is open.</T>;
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '50%', padding: 3 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.boxBg, borderRadius: 6, padding: 5,
    borderWidth: 1, borderColor: 'transparent' },
  slotOn: { borderColor: C.accent },
  slotWait: { borderColor: C.noteEdge, backgroundColor: C.noteBg },
  slotDraft: { borderColor: C.accent, borderStyle: 'dashed' },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  saveText: { flex: 1, fontSize: 12.5, color: C.dim },
  slotName: { fontSize: 9.5, color: C.dim, letterSpacing: 0.5 },
  slotItem: { fontSize: 11.5, lineHeight: 14, minHeight: 28 },
  empty: { color: C.dim },
  pick: { marginTop: 6, padding: 6 },
  pickTitle: { fontFamily: F.bold, fontSize: 14, marginBottom: 4 },
  dim: { color: C.dim, fontSize: 13 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 5 },
  optPressed: { backgroundColor: C.chipOn },
  optName: { flex: 1, fontSize: 13.5 },
  lv: { fontSize: 12, color: C.dim, minWidth: 34, textAlign: 'right' },
  tagWorn: { fontSize: 11, color: C.dim, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 6 },
  pickBtns: { flexDirection: 'row', gap: 6, justifyContent: 'flex-end', marginTop: 6 },
  msg: { backgroundColor: C.noteBg, borderWidth: 1, borderColor: C.noteEdge, padding: 6, marginTop: 6, fontSize: 12.5, color: C.noteText },
  msgBad: { color: C.err },
  hint: { color: C.dim, fontSize: 12.5, padding: 4, marginTop: 2 },
});
