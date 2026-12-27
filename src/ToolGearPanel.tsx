// (2026-12-04) The gear slots of the Play tab's Fish and Craft: fishing or crafting gear the character owns in the game,
// worn here only (nothing moves in the game), with the game's own item pictures. The choice is kept per character and per
// tab on this phone ('gear.fish.<name>' / 'gear.craft.<name>'); what it adds up to goes back through onBonus.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F, T } from './ui';
import { ItemIcon } from './MeScreen';
import { getJSON, setJSON } from './store';
import { Card } from './armory';
import { Bonus, bonusOf, describe, fits, NO_BONUS, SLOTS, TOOL_GEAR, Worn } from './toolgear';

export default function ToolGear({ game, card, base, crafts, locked, onBonus }: {
  game: 'fish' | 'craft'; card: Card | null; base: string; crafts: string[]; locked?: boolean; onBonus: (b: Bonus) => void;
}) {
  const who = card?.name || '';
  const owned = useMemo(() => (card?.tools || []).filter((id) => TOOL_GEAR[String(id)]), [card]);
  const mjob = card?.mjob || 1, mlvl = card?.mlvl || 1;
  const [worn, setWorn] = useState<Worn>({});
  const [loadedFor, setLoadedFor] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const profile = who ? `gear.${game}.${who}` : '';
  const ready = !!profile && loadedFor === profile;

  useEffect(() => {
    setOpen(null);
    setLoadedFor('');
    if (!profile) return;
    let gone = false;
    getJSON<Worn>(profile, {}).then((w) => { if (!gone) { setWorn(w || {}); setLoadedFor(profile); } });
    return () => { gone = true; };
  }, [profile]);
  useEffect(() => { if (locked) setOpen(null); }, [locked]);

  const bonus = useMemo(() => (ready ? bonusOf(game, worn, owned, mjob, mlvl) : NO_BONUS), [game, worn, owned, mjob, mlvl, ready]);
  const key = JSON.stringify(bonus);
  useEffect(() => { onBonus(bonus); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (slot: string, id: number | null) => {
    if (locked || !ready) return;
    const next = { ...worn };
    if (id) next[slot] = id; else delete next[slot];
    setWorn(next);
    setOpen(null);
    setJSON(profile, next);
  };

  // A selection made before the next read completes could copy the previous character's other slots.
  if (!card || !ready) return null;
  const slots = SLOTS[game];
  const any = slots.some((s) => fits(game, s, owned, mjob, mlvl, {}).length);
  const total = game === 'fish'
    ? (bonus.fish ? `Fishing +${bonus.fish}` : '')
    : [...bonus.craft.map((v, c) => (v ? `${crafts[c]} +${v}` : '')).filter(Boolean),
       ...bonus.ring.map((r, c) => (r ? `${crafts[c]} ring` : '')).filter(Boolean)].join(', ');
  return (
    <View style={st.box}>
      <View style={st.headRow}>
        <T style={st.title}>{game === 'fish' ? 'FISHING GEAR' : 'CRAFTING GEAR'}</T>
        <T style={st.total}>{total || (any ? 'nothing worn' : '')}</T>
      </View>
      {!any ? (
        <T style={st.none}>
          {game === 'fish'
            ? `${who} has no fishing gear yet. Fisherman's and Angler's clothes and Waders raise fishing skill here, as in the game.`
            : `${who} has no crafting gear yet. Guild aprons, gloves, spectacles and craft rings help here, as in the game.`}
        </T>
      ) : (
        <>
          <View style={st.grid}>
            {slots.map((s) => {
              const id = worn[s.key];
              const g = id ? TOOL_GEAR[String(id)] : null;
              const ok = !!id && fits(game, s, owned, mjob, mlvl, worn).includes(id);
              const choices = fits(game, s, owned, mjob, mlvl, worn);
              return (
                <Pressable key={s.key} disabled={locked || (!choices.length && !id)} onPress={() => setOpen(open === s.key ? null : s.key)}
                  style={({ pressed }) => [st.slot, open === s.key && st.slotOpen, pressed && st.pressed, !choices.length && !id && st.slotDim]}>
                  <ItemIcon id={ok ? id : undefined} base={base} size={28} />
                  <View style={{ flex: 1 }}>
                    <T style={st.slotName}>{s.label.toUpperCase()}</T>
                    <T style={st.slotItem} numberOfLines={1}>{ok && g ? g.name : '-'}</T>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {open && !locked ? (
            <View style={st.list}>
              {fits(game, slots.find((s) => s.key === open)!, owned, mjob, mlvl, worn).map((id) => {
                const g = TOOL_GEAR[String(id)];
                return (
                  <Pressable key={id} onPress={() => put(open, id)}
                    style={({ pressed }) => [st.row, worn[open] === id && st.rowOn, pressed && st.pressed]}>
                    <ItemIcon id={id} base={base} size={28} />
                    <View style={{ flex: 1 }}>
                      <T style={st.rowName}>{g.name}</T>
                      <T style={st.rowSub}>{describe(g, crafts)}{g.level > 1 ? ` · Lv. ${g.level}` : ''}</T>
                    </View>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => put(open, null)} style={({ pressed }) => [st.row, pressed && st.pressed]}>
                <ItemIcon base={base} size={28} />
                <T style={[st.rowName, { color: C.dim }]}>Nothing</T>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  box: { marginTop: 8, backgroundColor: C.paneBg, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  title: { fontSize: 10.5, color: C.dim, letterSpacing: 1, fontFamily: F.semi },
  total: { flex: 1, textAlign: 'right', fontSize: 12, color: C.accent, fontFamily: F.semi },
  none: { fontSize: 12.5, color: C.dim, lineHeight: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slot: { flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.boxBg, borderWidth: 1,
    borderColor: C.line, borderRadius: 4, padding: 4 },
  slotOpen: { borderColor: C.accent },
  slotDim: { opacity: 0.45 },
  slotName: { fontSize: 9.5, color: C.dim, letterSpacing: 0.5 },
  slotItem: { fontSize: 12.5, lineHeight: 15, fontFamily: F.semi },
  pressed: { backgroundColor: C.rowPressed },
  list: { marginTop: 6, borderRadius: 6, overflow: 'hidden', backgroundColor: C.boxBg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  rowOn: { backgroundColor: C.rowPressed },
  rowName: { fontFamily: F.semi, fontSize: 13.5, color: C.link },
  rowSub: { fontSize: 12, color: C.dim },
});
