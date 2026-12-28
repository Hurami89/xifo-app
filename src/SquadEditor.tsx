// Live controls on Me > Squad. Synced equipment and levels remain visible separately.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Btn, C, F, Field, T, Win } from './ui';
import { JOBS } from './armory';
import { LiveMate, SquadAction, squadRequest, validName } from './squadLink';

type Edit = 'new' | 'job' | 'sub' | 'rename';
const labels = { new: 'Create mate', job: 'Main job', sub: 'Support job', rename: 'Rename' };

function Editor({ mate, busy, save, cancel }: {
  mate: LiveMate | null; busy: boolean; save: (action: SquadAction) => void; cancel: () => void;
}) {
  const [mode, setMode] = useState<Edit>(mate ? 'job' : 'new');
  const [name, setName] = useState(mate?.name ?? '');
  const [job, setJob] = useState(mate?.main ?? 'WAR');
  const named = mode === 'new' || mode === 'rename';
  const original = mode === 'sub' ? mate?.sub : mate?.main;
  const unchanged = mode === 'rename' ? name.trim() === mate?.name : job === original;
  const submit = () => {
    if (busy || unchanged || (named && !validName(name.trim()))) return;
    if (mode === 'new') save({ kind: 'new', name: name.trim(), job });
    else if (mate && mode === 'rename') save({ kind: 'rename', mate, name: name.trim() });
    else if (mate && (mode === 'job' || mode === 'sub')) save({ kind: mode, mate, job });
  };
  return (
    <View style={st.editor}>
      <T accessibilityRole="header" style={st.strong}>{mate ? 'Edit ' + mate.name : 'New squad mate'}</T>
      {mate && (
        <View style={st.choices}>
          {(['job', 'sub', 'rename'] as const).map(kind => (
            <Btn key={kind} label={labels[kind]} active={mode === kind} disabled={busy} onPress={() => {
              setMode(kind);
              setJob(kind === 'sub' ? mate.sub : mate.main);
            }} />
          ))}
        </View>
      )}
      {named && (
        <>
          <T style={st.hint}>Name · 3 to 15 letters</T>
          <Field accessibilityLabel="Squad mate name" placeholder="Mira" autoCapitalize="words" maxLength={15}
                 value={name} editable={!busy} onChangeText={setName} />
          {name && !validName(name.trim()) ? <T style={st.error}>Use letters A to Z only, with no spaces.</T> : null}
        </>
      )}
      {mode !== 'rename' && (
        <>
          <T style={st.hint}>{mode === 'sub' ? 'Support job' : 'Main job'} · {job === 'NONE' ? 'None' : job}</T>
          <View style={st.choices}>
            {(mode === 'sub' ? ['NONE', ...JOBS] : JOBS).map(j => {
              const disabled = busy || (mode === 'sub' && j === mate?.main);
              return (
                <Pressable key={j} accessibilityRole="button" accessibilityState={{ selected: j === job, disabled }}
                    accessibilityLabel={j === 'NONE' ? 'No support job' : j} disabled={disabled} onPress={() => setJob(j)}
                    style={({ pressed }) => [st.job, job === j && st.selected, (disabled || pressed) && st.dim]}>
                  <T style={[st.code, j === job && st.on]}>{j === 'NONE' ? 'None' : j}</T>
                </Pressable>
              );
            })}
          </View>
          <T style={st.hint}>Your world checks which jobs you can use.</T>
        </>
      )}
      <View style={st.choices}>
        <Btn primary label={mode === 'new' ? 'Create mate' : mode === 'rename' ? 'Save name' : 'Save job'} onPress={submit}
             disabled={busy || unchanged || (named && !validName(name.trim()))} />
        <Btn label="Cancel" disabled={busy} onPress={cancel} />
      </View>
    </View>
  );
}

export default function SquadEditor({ char }: { char: string }) {
  const [rows, setRows] = useState<LiveMate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<LiveMate | 'new' | null>(null);
  const pending = useRef(false);
  const seq = useRef(0);

  async function run(action: SquadAction) {
    if (pending.current) return;
    pending.current = true;
    const op = ++seq.current;
    const current = () => seq.current === op;
    setBusy(true);
    setError('');
    setNote(action.kind === 'list' ? 'Reading your squad…' : 'Sending your change…');
    try {
      const next = await squadRequest(char, action, current, setNote);
      if (!current() || !next) return;
      setRows(next);
      setEdit(null);
      setNote(action.kind === 'list' ? '' : 'Saved in game. Use /say !ps2 squad to call your mates.');
    } catch (e) {
      if (!current()) return;
      setRows(null);
      setNote('');
      setEdit(null);
      setError(e instanceof Error ? e.message : 'Could not confirm the change. Refresh before trying again.');
    } finally {
      if (current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    // The parent keys this panel by character. Stop polling a previous request on unmount.
    const start = setTimeout(() => { void run({ kind: 'list' }); }, 0);
    return () => { clearTimeout(start); seq.current++; pending.current = false; };
  }, [char]);

  return (
    <Win title="Live squad" style={st.panel}>
      <View style={st.head}>
        <T style={[st.strong, st.fill]}>{char}{rows ? ' · ' + rows.length + ' / 18' : ''}</T>
        <Btn label="Refresh squad" onPress={() => run({ kind: 'list' })} disabled={busy || !!edit} />
      </View>
      {note ? <T accessibilityLiveRegion="polite" style={st.note}>{note}</T> : null}
      {error ? <T accessibilityRole="alert" style={st.error}>{error}</T> : null}
      {!rows && <T style={st.hint}>Log in as {char} on The Hub or in your own world, then refresh. Keep that character in game while you edit.</T>}
      {rows && !edit && (
        <>
          {!rows.length && <T style={st.hint}>Your squad is empty. Choose a name and main job to create your first mate.</T>}
          <View style={st.choices}>
            <Btn primary label="New squad mate" disabled={busy || rows.length >= 18} onPress={() => { setEdit('new'); setNote(''); }} />
          </View>
          {rows.map(m => (
            <View key={m.id} style={st.row}>
              <T style={st.slot}>{m.slot}</T>
              <View style={st.fill}>
                <T style={st.strong}>{m.name}</T>
                <T style={st.hint}>{m.main}{m.sub === 'NONE' ? '' : ' / ' + m.sub}</T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={'Edit ' + m.name} disabled={busy}
                  accessibilityState={{ disabled: busy }} style={({ pressed }) => [st.job, (busy || pressed) && st.dim]}
                  onPress={() => { setEdit(m); setNote(''); }}>
                <T style={st.code}>Edit</T>
              </Pressable>
            </View>
          ))}
        </>
      )}
      {edit && <Editor mate={edit === 'new' ? null : edit} busy={busy} cancel={() => setEdit(null)} save={run} />}
    </Win>
  );
}

const st = StyleSheet.create({
  panel: { marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: C.line, gap: 10, paddingTop: 8, marginTop: 8 },
  fill: { flex: 1, minWidth: 0 },
  slot: { color: C.dim, textAlign: 'center', fontVariant: ['tabular-nums'], width: 26 },
  strong: { fontFamily: F.bold, fontSize: 16, color: C.accent },
  hint: { color: C.dim, fontSize: 14, lineHeight: 20, marginTop: 4 },
  error: { color: C.err, fontSize: 14, lineHeight: 20, marginTop: 8 },
  note: { color: C.noteText, backgroundColor: C.noteBg, borderColor: C.noteEdge, borderWidth: 1, padding: 8, borderRadius: 7, marginTop: 8 },
  editor: { gap: 6, borderTopColor: C.line, borderTopWidth: 1, paddingTop: 12, marginTop: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  job: { minHeight: 44, minWidth: 52, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center',
    backgroundColor: C.chipBg, borderColor: C.chipEdge, borderWidth: 1, borderRadius: 7 },
  code: { color: C.chipText, fontFamily: F.bold, fontSize: 14 },
  selected: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  on: { color: C.chipOnText },
  dim: { opacity: 0.55 },
});
