// (2026-12-10) Me > Squad: a character's RECRUITS and their merits.
// A recruit is a bot player that belongs to one of your characters (the game's Squads menu, Bots tab). It earns limit
// points and merit points as a player does, and you spend them for it: in the game (the Squads menu's Merits button),
// on the launcher's Squad tab, and here.
// Nothing here changes a merit itself. xiforever.com holds what your launcher last sent (GET /recruits) and takes a
// change as a wish (POST /recruits/wish); the launcher passes it to the game while the game runs on your PC, and the
// GAME carries it out with its own checks (merit points, the merit's maximum, its group's limit).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { Btn, C, F, T, Win } from './ui';
import { Recruit, RecruitMerit, recruits, recruitWish } from './armory';

const LOOK_EVERY = 20000;      // how often the list is asked for again while the page is open

const confirm = (title: string, text: string, yes: () => void) => {
  if (Platform.OS === 'web') { if ((globalThis as any).confirm?.(`${title}\n\n${text}`)) yes(); return; }
  Alert.alert(title, text, [{ text: 'No', style: 'cancel' }, { text: 'Yes', onPress: yes }]);
};

/** What stands beside a merit: what waits for the game, or what the next upgrade costs. */
export const meritNote = (m: RecruitMerit): string => {
  if (m.queued) return `${m.queued > 0 ? '+' : ''}${m.queued} waiting`;
  if (m.count < m.max) return `next: ${m.next} point${m.next === 1 ? '' : 's'}`;
  return 'at its maximum';
};
/** May + be pressed? Only what the game would surely refuse is stopped here. */
export const canRaise = (r: Recruit, m: RecruitMerit): boolean => m.count + m.queued < m.max && r.points > 0;
export const canLower = (m: RecruitMerit): boolean => m.count + m.queued > 0;
/** This character's recruits, by name. */
export const recruitsOf = (all: Recruit[] | undefined, char: string): Recruit[] =>
  (all || []).filter((r) => (r.char || '').toLowerCase() === char.toLowerCase()).sort((a, b) => a.name.localeCompare(b.name));

export default function RecruitMerits({ char }: { char: string }) {
  const [list, setList] = useState<Recruit[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [group, setGroup] = useState('hp');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const alive = useRef(true);

  const load = useCallback(async () => {
    const out = await recruits();
    if (!alive.current || !out.recruits) return;      // (an older xiforever.com, not paired, offline: what is shown stays)
    setList(out.recruits);
    setNotes(out.notes || []);
  }, []);

  useEffect(() => {
    alive.current = true;
    load();
    const t = setInterval(load, LOOK_EVERY);
    return () => { alive.current = false; clearInterval(t); };
  }, [load]);

  const change = async (r: Recruit, m: RecruitMerit, delta: number) => {
    if (busy) return;
    setBusy(true);
    const out = await recruitWish(r.id, m.id, delta);
    if (!alive.current) return;
    setBusy(false);
    if (out.recruits) { setList(out.recruits); setNotes(out.notes || []); }
    setMsg(out.error ? out.error : `${r.name}: ${m.label} one ${delta > 0 ? 'up' : 'down'}. The game does it the next time ${r.name} is with you.`);
  };

  const mine = recruitsOf(list, char);
  if (!mine.length) return null;
  return (
    <>
      {mine.map((r) => {
        const isOpen = open === r.id;
        const g = r.groups.find((x) => x.key === group);
        return (
          <Win key={r.id} title="" style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T style={st.name}>{r.name}</T>
                <T style={st.job}>{r.job}{r.level} <T style={st.tag}>Recruit</T></T>
                <T style={st.sub}>{r.status}</T>
                {r.waiting ? <T style={st.wait}>{r.waiting} change{r.waiting === 1 ? '' : 's'} waiting for the game</T> : null}
              </View>
              <Btn small label="Merits" active={isOpen} onPress={() => { setOpen(isOpen ? null : r.id); setMsg(''); }} />
            </View>
            {isOpen && (
              <View style={{ marginTop: 8 }}>
                <View style={st.groups}>
                  {r.groups.map((x) => <Btn key={x.key} small label={x.name} active={x.key === group} onPress={() => setGroup(x.key)} />)}
                </View>
                {g && g.merits.length ? g.merits.map((m) => (
                  <View key={m.id} style={st.row}>
                    <View style={{ flex: 1 }}>
                      <T style={st.merit}>{m.label}</T>
                      <T style={[st.note, m.queued ? { color: C.accent } : null]}>{meritNote(m)}</T>
                    </View>
                    <T style={st.count}>{m.count} / {m.max}</T>
                    <Btn small label="-" disabled={busy || !canLower(m)} style={st.pm}
                      onPress={() => confirm('Lower a merit', `Lower ${r.name}'s ${m.label} by one? The merit points are NOT given back, as in the game's own merit menu.`,
                        () => change(r, m, -1))} />
                    <Btn small label="+" disabled={busy || !canRaise(r, m)} style={st.pm} onPress={() => change(r, m, 1)} />
                  </View>
                )) : <T style={st.none}>None in this group for its job in this world.</T>}
                {msg ? <T style={st.msg}>{msg}</T> : null}
                {r.results.length ? <T style={st.sub}>Last changes:{'\n'}{r.results.join('\n')}</T> : null}
                {notes.length ? <T style={st.msg}>{notes.join('\n')}</T> : null}
                <T style={st.how}>The game carries a change out the next time {r.name} is with you, while the game runs on your PC with
                  the launcher. It checks the merit points, the merit's maximum and its group's limit, as its own merit menu does.</T>
              </View>
            )}
          </Win>
        );
      })}
    </>
  );
}

const st = StyleSheet.create({
  name: { fontFamily: F.bold, fontSize: 20, color: C.accent },
  job: { fontFamily: F.bold, fontSize: 16, marginTop: 2 },
  tag: { fontFamily: F.reg, fontSize: 12, color: C.dim },
  sub: { color: C.dim, fontSize: 13, lineHeight: 18, marginTop: 2 },
  wait: { color: C.accent, fontSize: 13, marginTop: 2 },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.boxBg, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 6, marginBottom: 3 },
  merit: { fontFamily: F.semi, fontSize: 14 },
  note: { fontSize: 11.5, color: C.dim },
  count: { fontFamily: F.bold, fontSize: 14, minWidth: 48, textAlign: 'right' },
  pm: { minWidth: 40 },
  none: { color: C.dim, fontSize: 14, padding: 4 },
  msg: { backgroundColor: C.noteBg, borderWidth: 1, borderColor: C.noteEdge, color: C.noteText, padding: 6, marginTop: 6, fontSize: 13 },
  how: { color: C.dim, fontSize: 12, lineHeight: 17, marginTop: 8 },
});
