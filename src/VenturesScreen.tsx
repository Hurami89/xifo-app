// VENTURES (Play tab): send squad mates off to level at a real exp camp of the era while you do something else. Pick a character,
// pick one or more mates (together they go as one party), a camp that fits their level and how long (1-12 hours).
// The hub plans the whole venture; this screen plays it back as a pixel scene with a timer, and when they come home
// shows what happened and what they brought. Exp (a flat 3,000 an hour) goes to each mate in the game, gil to the
// character, items to the delivery box: the launcher takes them in while you play (or at the next PLAY).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Btn, F, Icon, Pane, Strip, T, Win } from './ui';
import { PairBox } from './MeScreen';
import { JOBS, siteUrl } from './armory';
import { TH } from './theme';
import { sfx, useMusic } from './sfx';
import { Camp, cachedCamps, cachedState, fetchState, markSeen, newVentureId, recall, RosterChar, RosterMate, setJob, start, State, Venture } from './ventures/api';
import Stage, { MatePortrait, stateAt } from './ventures/Stage';
import { useVentureFocus } from './ventures/playback';
import { CampPreview, CampTile, JobPlate } from './ventures/CampPreview';
import { jobColor } from './ventures/visuals';

const RACE = ['', 'Hume', 'Hume', 'Elvaan', 'Elvaan', 'Tarutaru', 'Tarutaru', 'Mithra', 'Galka'];
const n = (v: number) => Math.round(v).toLocaleString('en-US');
const clock = (sec: number) => {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(s).padStart(2, '0')}`;
};
/** Who is on a venture, short: "Volker & Ayame", "Volker, Ayame +4". */
const names = (ms: { name: string }[]) => (ms.length <= 2 ? ms.map((m) => m.name).join(' & ') : `${ms[0].name}, ${ms[1].name} +${ms.length - 2}`);
const confirm = (title: string, text: string, yes: () => void) => {
  if (Platform.OS === 'web') { if ((globalThis as any).confirm?.(`${title}\n\n${text}`)) yes(); return; }
  Alert.alert(title, text, [{ text: 'No', style: 'cancel' }, { text: 'Yes', onPress: yes }]);
};

// Compare the facts a player approved, not the entire server response. A new clock
// tick should not close a review, but a replacement in the same squad slot must.
function planKey(owner: string, mates: RosterMate[], camp: Camp, hours: number, exp: number) {
  return JSON.stringify([owner, mates.map(m => [m.slot, m.jobRef, m.name, m.job, m.sjob, m.level]),
    camp.id, camp.title, camp.spot, hours, exp]);
}

export default function VenturesScreen({ active = true }: { active?: boolean }) {
  const focused = useVentureFocus(active);
  useMusic('ventures', focused);   // (2026-11-25) the Ventures music while this tab shows
  const [state, setState] = useState<State | null>(null);
  const [camps, setCamps] = useState<Record<string, Camp>>({});
  const [unpaired, setUnpaired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [who, setWho] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [campId, setCampId] = useState<string | null>(null);
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const sending = useRef(false);
  const loadId = useRef(0);
  const [report, setReport] = useState<Venture | null>(null);
  const [how, setHow] = useState(false);
  const [allPast, setAllPast] = useState(false);
  const [jobsOf, setJobsOf] = useState<RosterMate | null>(null);   // (2026-11-28) the mate whose jobs are being changed
  const [, setNow] = useState(0);
  const visible = focused && !report && !jobsOf;
  const offset = useRef(0);                       // hub clock minus this device's clock

  const now = () => Date.now() / 1000 + offset.current;

  const load = useCallback(async () => {
    if (sending.current) return;
    const id = ++loadId.current;
    setLoading(true);
    const haveCamps = Object.keys(camps).length > 0;
    const out = await fetchState(!haveCamps);
    if (id !== loadId.current) return;
    setLoading(false);
    if (out.unpaired) { setReview(null); setPicked([]); setState(null); setUnpaired(true); return; }
    setUnpaired(false);
    if (out.error) { setNote(out.error); return; }
    setNote('');
    offset.current = out.now - Date.now() / 1000;
    if (out.camps) setCamps(Object.fromEntries(out.camps.map((c) => [c.id, c])));
    setState(out);
  }, [camps]);

  useEffect(() => {
    (async () => {
      const cc = await cachedCamps();
      if (cc) setCamps(Object.fromEntries(cc.map((c) => [c.id, c])));
      const cs = await cachedState();
      if (cs) setState(cs);
      load();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The hub continues to advance Ventures while the player is on a different screen.
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (focused && !wasFocused.current) void load();
    wasFocused.current = focused;
  }, [focused, load]);
  useEffect(() => {
    if (!focused) return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [focused, load]);

  const roster = state?.roster || [];
  const char: RosterChar | undefined = roster.find((r) => r.name === who) || roster[0];
  const mine = (state?.ventures || []).filter((v) => char && v.char === char.name);
  const t = now();
  const out = mine.filter((v) => t < v.end);
  const ticking = visible && out.length > 0;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(x => x + 1), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  const back = mine.filter((v) => t >= v.end).sort((a, b) => b.end - a.end);
  const fresh = back.filter((v) => !v.seen);
  const away = new Set(out.flatMap((v) => v.slots));
  const home = (char?.mates || []).filter((m) => !away.has(m.slot));
  const chosen = home.filter((m) => picked.includes(m.slot));
  const low = chosen.length ? Math.min(...chosen.map((m) => m.level)) : 0;
  const fits = useMemo(() => {
    if (!low) return [] as Camp[];
    const all = Object.values(camps);
    const ok = all.filter((c) => c.lo <= low && low <= c.hi && c.solo === (low < (state?.partyFrom || 10)));
    return ok.length ? ok : all.filter((c) => c.lo - 3 <= low && low <= c.hi + 3).slice(0, 4);
  }, [camps, low, state?.partyFrom]);
  const camp = fits.find((c) => c.id === campId) || fits[0];
  const choices = state?.hours || [1, 2, 4, 8, 12];
  const duration = choices.includes(hours) ? hours : choices[0];
  const estimate = (state?.expPerHour || 3000) * duration;
  const plan = char && camp && chosen.length && duration
    ? planKey(char.name, chosen, camp, duration, estimate) : null;
  useEffect(() => {
    if (review && review !== plan && !busy) {
      setReview(null);
      setNote('Your squad or camp changed. Check the plan again.');
    }
  }, [review, plan, busy]);

  const send = async () => {
    if (!char || !camp || !review || review !== plan || loading || sending.current || !focused) return;
    sending.current = true;
    setBusy(true);
    try {
      const res = await start({ id: newVentureId(), char: char.name, slots: chosen.map((m) => m.slot), camp: camp.id, hours: duration });
      if (res.error) { setNote(res.error); sfx('miss', 0.5); return; }
      sfx('depart');
      setPicked([]);
      setReview(null);
    } finally {
      sending.current = false;
      setBusy(false);
    }
    void load();
  };
  const bringHome = (v: Venture) => confirm('Call them home early?', 'They come back now with what they have earned so far.', async () => {
    const res = await recall(v.id);
    if (res.error) setNote(res.error);
    load();
  });
  const open = (v: Venture) => {
    if (!v.seen) sfx(v.results?.levels?.some((lv, i) => lv > (v.mates[i]?.level ?? lv)) ? 'levelup' : 'home');
    else sfx('select', 0.5);
    setReport(v);
    if (!v.seen) { markSeen(v.id); v.seen = true; }
  };

  if (unpaired) return <ScrollView contentContainerStyle={st.wrap}><PairBox onPaired={load} /></ScrollView>;
  if (report) return <Report v={report} camps={camps} active={focused} close={() => setReport(null)} />;
  if (jobsOf && char) return <Jobs char={char} m={jobsOf} close={(changed) => { setJobsOf(null); if (changed) load(); }} />;
  if (review && review === plan && char && camp) return (
    <ScrollView key="review" contentContainerStyle={st.wrap}>
      <Win title="Review venture" style={st.gap} bodyStyle={st.review}>
        <Stage active={visible} preview camps={camps} events={[{ t: 0, k: 'arrive', camp: camp.id }]} sec={10}
          over={false} mates={chosen} party={[]} label={camp.title} />
        <T style={st.heading}>{char.name}’s squad</T>
        <Pane>
          {chosen.map(m => <View key={m.slot} style={st.fact}>
            <T style={st.b}>{m.name}</T><T style={st.value}>{JOBS[m.job - 1]} · Lv. {m.level}</T>
          </View>)}
        </Pane>
        <T style={st.heading}>{camp.title}</T>
        <T style={st.p}>{camp.spot}</T>
        <Pane>
          <View style={st.fact}><T>Duration</T><T style={st.value}>{duration} {duration === 1 ? 'hour' : 'hours'}</T></View>
          <View style={st.fact}><T>Est. EXP each</T><T style={st.value}>{n(estimate)}</T></View>
        </Pane>
        {note ? <T accessibilityRole="alert" style={st.err}>{note}</T> : null}
        <Btn primary wrap label={busy ? 'Sending…' : 'Send them off'} disabled={busy || loading || !focused} onPress={send} />
        <Btn label="Edit plan" disabled={busy} onPress={() => setReview(null)} />
      </Win>
    </ScrollView>
  );

  const intro = (
    <T style={st.p}>Send squad mates out to level at the real exp camps of the era while you do something else.
      They earn <T style={st.b}>{n(state?.expPerHour || 3000)} exp an hour</T>, plus whatever the camp drops. It all
      arrives in your game: exp and gil when you're logged in, items according to your storage settings.</T>
  );
  const gone = (char?.mates || []).filter((m) => away.has(m.slot));
  const past = back.filter((v) => v.seen);

  return (
    <ScrollView contentContainerStyle={st.wrap} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      {note ? <T style={st.err}>{note}</T> : null}
      {roster.length > 1 ? (
        <View style={st.chips}>
          {roster.map((r) => (
            <Btn key={r.name} small label={r.name} active={char?.name === r.name} onPress={() => { setWho(r.name); setPicked([]); }} />
          ))}
        </View>
      ) : null}
      {!roster.length ? (
        <Win title="Ventures" style={st.gap}>
          {intro}
          <T style={[st.p, { marginTop: 6 }]}>No squads yet. Press PLAY once in the paired launcher to sync your squad.
            Era characters and fallen permadeath characters can’t send squads on ventures.</T>
        </Win>
      ) : null}

      {fresh.map((v) => (
        <Pressable key={v.id} onPress={() => open(v)} accessibilityRole="button" accessibilityLabel="Read the report">
          <Win title={`Back from ${camps[v.camp]?.title || 'their venture'}`} style={st.gap} bodyStyle={{ padding: 0 }}>
            <Stage active={visible} camps={camps} events={v.events} sec={v.end - v.start} over mates={v.mates} party={v.party}
              label={camps[v.camp]?.title} />
            <View style={st.under}>
              <T style={st.who} numberOfLines={1}>{names(v.mates)}</T>
              <T style={st.small}>
                +{n(v.results.exp[0] || 0)} exp{v.results.gil ? `, ${n(v.results.gil)} gil` : ''}, {v.results.items.reduce((a, i) => a + i[1], 0)} item(s).
                <T style={st.link}>  Read the report ›</T>
              </T>
            </View>
          </Win>
        </Pressable>
      ))}

      {out.map((v) => {
        const sec = t - v.start;
        const s = stateAt(v.events, sec, false);
        const { exp, kills } = s;
        const latest = s.latest && lineOf(s.latest, camps);
        const c = camps[s.camp];
        return (
          <Win key={v.id} title={c ? c.title : 'On the road'} style={st.gap} bodyStyle={{ padding: 0 }}
            right={<T style={st.left}>back in {clock(v.end - t)}</T>}>
            <Stage active={visible} camps={camps} events={v.events} snapshot={s} sec={sec} over={false} mates={v.mates} party={v.party}
              label={s.phase === 'road' ? 'On the road...' : s.phase === 'rest' ? 'Resting' : s.fighting ? c?.spot : 'Regrouping'} />
            <View style={st.barBack}><View style={[st.bar, { width: `${Math.max(0, Math.min(100, (sec / Math.max(1, v.end - v.start)) * 100))}%` }]} /></View>
            <View style={st.under}>
              <View style={[st.row, { alignItems: 'center' }]}>
                <T style={st.who} numberOfLines={1}>{names(v.mates)}</T>
                <T style={[st.small, { color: TH.accent, fontFamily: F.semi }]}>{kills} {kills === 1 ? 'kill' : 'kills'} · +{n(exp)} EXP</T>
              </View>
              <View style={[st.row, { alignItems: 'center', marginTop: 4 }]}>
                <T style={[st.small, { flex: 1, color: TH.dim }]} numberOfLines={2}>{latest || 'Traveling to camp.'}</T>
                <Btn small label="Call home" onPress={() => bringHome(v)} />
              </View>
            </View>
          </Win>
        );
      })}

      {char ? (
        <Win title="" style={st.gap}>
          <View style={st.sectionHead}>
            <T accessibilityRole="header" style={st.heading}>{char.name}’s squad</T>
            {home.length ? <T accessibilityLiveRegion="polite" style={st.hint}>{chosen.length} of {home.length} selected</T> : null}
          </View>
          {home.length ? (
              <Pane style={st.choices}>
                {home.map((m) => {
                  const on = picked.includes(m.slot);
                  const code = JOBS[m.job - 1] || '?';
                  const tone = jobColor[code] || '#efd499';
                  return (
                    <View key={m.slot} style={[st.squadRow, on && st.marked]}>
                      <Pressable onPress={() => setPicked((p) => p.includes(m.slot) ? p.filter((x) => x !== m.slot) : [...p, m.slot])}
                        accessibilityRole="checkbox" accessibilityLabel={`${m.name}, ${code}, level ${m.level}`}
                        accessibilityState={{ checked: on }} aria-checked={on}
                        style={({ pressed }) => [st.pickMate, pressed && st.pressed]}>
                        <LinearGradient colors={['#273e5c', '#102032', '#081326']} style={[st.badge, { borderColor: on ? '#ffd987' : tone + '85' }]}>
                          <MatePortrait mate={m} size={50} />
                        </LinearGradient>
                        <View style={{ flex: 1 }}>
                          <T style={[st.b, on && { color: TH.accent }]}>{m.name}</T>
                          <T style={[st.small, { color: TH.dim }]}>{RACE[m.race]} · {code} Lv.{m.level}{m.sjob ? `/${JOBS[m.sjob - 1] || '?'}` : ''}{m.pending ? ' *' : ''}</T>
                        </View>
                        <View style={[st.tick, on && st.tickOn]}>{on ? <Icon name="check" size={16} color={TH.chipOnText} /> : null}</View>
                      </Pressable>
                      <Btn small label="Jobs" onPress={() => { sfx('select', 0.5); setJobsOf(m); }} />
                    </View>
                  );
                })}
              </Pane>
          ) : (
            <T style={st.p}>{char.mates.length ? 'Everyone is out on a venture.' : 'No squad mates on this character yet.'}</T>
          )}
          {gone.length && home.length ? <T style={[st.small, { color: TH.dim, marginBottom: 8 }]}>Away: {gone.map((m) => m.name).join(', ')}</T> : null}
          {chosen.length ? (
            <>
              <View style={st.sectionHead}>
                <T accessibilityRole="header" style={st.heading}>Camp</T>
                {low < (state?.partyFrom || 10) ? <T style={st.hint}>Solo hunting below level {state?.partyFrom || 10}</T> : null}
              </View>
              <Pane style={st.choices}>
                {fits.map((c) => (
                  <Pressable key={c.id} onPress={() => { setCampId(c.id); sfx('select', 0.5); }} accessibilityRole="radio" accessibilityLabel={c.title}
                    accessibilityState={{ checked: camp === c }} aria-checked={camp === c}
                    style={({ pressed }) => [st.camp, camp === c && st.marked, pressed && st.pressed]}>
                    <View style={[st.tick, st.round, camp === c && st.tickOn]}>{camp === c ? <View style={st.pip} /> : null}</View>
                    <CampTile camp={c} selected={camp === c} />
                    <View style={{ flex: 1 }}>
                      <T style={[st.b, camp === c && { color: TH.accent }]}>{c.title}</T>
                      <T style={st.small}>{c.spot} · Lv {c.lo}-{c.hi}</T>
                      <T style={[st.small, { color: TH.dim }]} numberOfLines={2}>{c.mobs.map((m) => m.name).join(', ')}</T>
                    </View>
                  </Pressable>
                ))}
              </Pane>
              {camp ? (
                <CampPreview key={camp.id} camp={camp} camps={camps} mates={chosen} active={visible} />
              ) : <T style={st.p}>No camp fits these levels. Try another squad.</T>}
              <View style={st.sectionHead}>
                <T accessibilityRole="header" style={st.heading}>Duration</T>
                {duration ? <T style={st.hint}>{duration} {duration === 1 ? 'hour' : 'hours'}</T> : null}
              </View>
              <View style={st.hours} accessibilityRole="radiogroup" accessibilityLabel="Duration">
                {choices.map((h) => (
                  <Pressable key={h} accessibilityRole="radio" accessibilityLabel={`${h} ${h === 1 ? 'hour' : 'hours'}`}
                    accessibilityState={{ checked: duration === h }} aria-checked={duration === h}
                    onPress={() => setHours(h)} style={({ pressed }) => [st.hour, duration === h && st.hourOn, pressed && st.pressed]}>
                    <T style={[st.hourText, duration === h && st.hourSelected]}>{h} h</T>
                  </Pressable>
                ))}
              </View>
              <T accessibilityLiveRegion="polite" style={st.estimate}>{duration
                ? `About ${n(estimate)} EXP ${chosen.length > 1 ? 'per squad member' : 'for ' + chosen[0].name}.`
                : 'No durations available.'}</T>
              <Btn primary wrap label="Review venture" disabled={busy || !plan} onPress={() => setReview(plan)} />
            </>
          ) : null}
        </Win>
      ) : null}

      {past.length ? (
        <Win title="Past ventures" style={st.gap} bodyStyle={{ padding: 0 }}>
          {past.slice(0, allPast ? 20 : 3).map((v) => (
            <Pressable key={v.id} onPress={() => open(v)} style={st.mate}>
              <View style={{ flex: 1 }}>
                <T style={st.b} numberOfLines={1}>{camps[v.camp]?.title || v.camp} · {names(v.mates)}</T>
                <T style={[st.small, { color: TH.dim }]}>{new Date(v.end * 1000).toLocaleDateString()} · {v.hours}h{v.recalled ? ' (called home early)' : ''} ·
                  +{n(v.results.exp[0] || 0)} exp</T>
              </View>
              <T style={st.link}>›</T>
            </Pressable>
          ))}
          {past.length > 3 && !allPast ? (
            <Pressable onPress={() => setAllPast(true)} accessibilityRole="button" style={st.mate}>
              <T style={st.link}>Show all {Math.min(20, past.length)}</T>
            </Pressable>
          ) : null}
        </Win>
      ) : null}

      {roster.length ? (
        <Win title="" style={st.gap}>
          <Pressable onPress={() => setHow((v) => !v)} accessibilityRole="button" accessibilityLabel="How Ventures work"
            accessibilityState={{expanded:how}} style={{minHeight:44,justifyContent:'center'}}>
            <T style={st.link}>How Ventures work {how ? '▴' : '▾'}</T>
          </Pressable>
          {how ? <View style={{ marginTop: 8 }}>{intro}</View> : null}
        </Win>
      ) : null}
    </ScrollView>
  );
}

function lineOf(e: State['ventures'][number]['events'][number], camps: Record<string, Camp>): string {
  const mob = e.c && e.m != null ? camps[e.c]?.mobs[e.m]?.name : '';
  if (e.k === 'arrive') return `Arrived at ${camps[e.camp || '']?.title || 'camp'}.`;
  if (e.k === 'move') return `Moved on to ${camps[e.camp || '']?.title || 'a new camp'}.`;
  if (e.k === 'rest') return 'The party is resting by the fire.';
  if (e.k === 'party') return 'Joined a party.';
  if (e.k === 'kill') {
    if (e.up?.length) return `Defeated a ${mob} and levelled up to ${e.up[e.up.length - 1][1]}!`;
    if (e.sc) return `${e.sc} skillchain! Defeated ${mob}.`;
    if (e.close) return `Close call! Defeated a ${mob}.`;
    if (e.link) return `A ${mob} linked. Defeated both.`;
    return `Defeated a ${mob} (+${e.x} exp).`;
  }
  return '';
}

// (2026-11-28, Watts: "switch our squads jobs and sub job on the app") a mate's main and support job. The hub keeps the
// choice and the launcher puts it in the game at its next look; the game uses it the next time the mate is called.
function Jobs({ char, m, close }: { char: RosterChar; m: RosterMate; close: (changed: boolean) => void }) {
  const open = (m.allowed?.length ? m.allowed : char.unlocked?.length ? char.unlocked : [1, 2, 3, 4, 5, 6])
    .filter((j) => j >= 1 && j <= JOBS.length);
  const jobs = Array.from(new Set([...open, m.job, ...(m.sjob ? [m.sjob] : [])])).sort((a, b) => a - b);
  const [job, setJ] = useState(m.job);
  const [sjob, setS] = useState(m.sjob);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const lv = (j: number) => m.levels?.[String(j)] ?? (j === m.job ? m.level : 1);
  // (2026-11-29, Velderen) a launcher from before v0.4.0 sends no job list or levels: changing jobs would offer only the
  // six starter jobs with the wrong levels (and the change would never reach the game), so say what is needed instead.
  const oldLauncher = !m.levels;
  const save = async () => {
    setBusy(true);
    const res = await setJob({ char: char.name, slot: m.slot, jobRef: m.jobRef ?? null, job, sjob: sjob === job ? 0 : sjob });
    setBusy(false);
    if (res.error) { setErr(res.error); sfx('miss', 0.5); return; }
    sfx('select');
    close(true);
  };
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <Win title={`${m.name}'s jobs`} onClose={() => close(false)}>
        {oldLauncher ? (
          <>
            <T style={st.small}>
              Changing jobs here needs launcher v0.4.0 or newer. Update the launcher on your PC
              (SYSTEM {'>'} Settings {'>'} Updates), play once, and {m.name}'s jobs and levels show up here.
            </T>
            <View style={[st.chips, { marginTop: 10 }]}><Btn label="OK" onPress={() => close(false)} /></View>
          </>
        ) : <>
        {m.allowed?.length ? <T style={[st.small, { marginBottom: 6 }]}>Randomized: only the jobs Fate gave {m.name}.</T> : null}
        <JobPlate mate={{ ...m, job, level: lv(job) }} sub={sjob} />
        <Strip title="Main job" />
        <View style={st.chips}>
          {jobs.map((j) => (
            <Btn key={j} small active={j === job} label={`${JOBS[j - 1]} ${lv(j)}`} onPress={() => { setJ(j); if (sjob === j) setS(0); }} />
          ))}
        </View>
        <Strip title="Support job" />
        <View style={st.chips}>
          <Btn small active={!sjob} label="None" onPress={() => setS(0)} />
          {jobs.filter((j) => j !== job).map((j) => (
            <Btn key={j} small active={j === sjob} label={JOBS[j - 1]} onPress={() => setS(j)} />
          ))}
        </View>
        <T style={[st.small, { marginTop: 10, color: TH.dim }]}>
          It goes into your game the next time the launcher is running (within a minute while you play). A mate who is
          out with you takes it the next time you call them.
        </T>
        {err ? <T style={st.err}>{err}</T> : null}
        <View style={[st.chips, { marginTop: 10 }]}>
          <Btn primary label={busy ? 'Saving...' : 'Save'} disabled={busy || (job === m.job && sjob === m.sjob)} onPress={save} />
          <Btn label="Cancel" onPress={() => close(false)} />
        </View>
        </>}
      </Win>
    </ScrollView>
  );
}

// Replay a short excerpt locally. The completed report and its rewards are never mutated.
function Highlight({ v, camps, event, active }: { v: Venture; camps: Record<string, Camp>; event: Venture['events'][number]; active: boolean }) {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const playing = elapsed != null;
  const lead = Math.min(5, event.t);
  useEffect(() => {
    if (!playing || !active) return;
    let previous = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = Math.min(0.5, Math.max(0, (now - previous) / 1000));
      previous = now;
      setElapsed(t => t == null || t + delta >= lead + 4.8 ? null : t + delta);
    }, 250);
    return () => clearInterval(timer);
  }, [active, playing, lead]);
  const scene = camps[event.c || v.camp];
  const title = event.sc ? event.sc + ' skillchain' : event.up?.length ? 'level-up' :
    event.close ? 'close call' : event.link ? 'linked fight' : 'encounter';
  return <View style={st.replay}>
    {playing ? <Stage active={active} camps={camps} events={v.events} sec={event.t - lead + elapsed}
      over={false} mates={v.mates} party={v.party} label={scene?.title} /> : null}
    <Btn small label={playing ? 'End replay' : 'Replay ' + title} onPress={() => setElapsed(playing ? null : 0)} />
  </View>;
}

function Report({ v, camps, close, active }: { v: Venture; camps: Record<string, Camp>; close: () => void; active: boolean }) {
  const [icon, setIcon] = useState('');
  useEffect(() => { siteUrl().then((u) => setIcon(u + '/armory/i/')); }, []);
  const total = v.end - v.start;
  const kills = v.events.filter(e => e.k === 'kill' && e.t <= total);
  const firstKill = kills[0];
  const best = kills.find(e => e.sc) || kills.find(e => e.up?.length) || kills.find(e => e.close || e.link) || firstKill;
  const cards: { label: string; sec: number; still: 'road' | 'fight' | 'rest' | 'home' }[] = [
    { label: 'Setting off', sec: Math.max(1, (v.events.find((e) => e.k === 'arrive')?.t || 60) / 2), still: 'road' },
    { label: 'At camp', sec: firstKill ? Math.max(0, firstKill.t - 5) : total / 3, still: 'fight' },
    { label: best?.sc || (best?.up?.length ? 'Level up!' : 'The hunt'), sec: best ? best.t + 0.47 : total / 2, still: 'fight' },
    { label: 'Home again', sec: total, still: 'home' },
  ];
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <Win title={`Report: ${names(v.mates)}`} onClose={close}>
        <LinearGradient colors={['#1c3652', '#091629']} style={st.summary}>
          <T style={st.destination}>{camps[v.camp]?.title || v.camp}</T>
          <T style={st.totals}>+{n(v.results.exp.reduce((sum, xp) => sum + xp, 0))} total exp  ·  {n(v.results.gil || 0)} gil  ·  {n(v.results.items.reduce((sum, item) => sum + item[1], 0))} items</T>
        </LinearGradient>
        {best ? <Highlight v={v} camps={camps} active={active} event={best} /> : null}
        <View style={st.grid}>
          {cards.map((c, i) => (
            <View key={i} style={st.cell}>
              <Stage camps={camps} events={v.events} sec={c.sec} over={c.still === 'home'} mates={v.mates} party={v.party} still={c.still} />
              <T style={st.caption}><T style={st.ordinal}>0{i + 1}   </T>{c.label}</T>
            </View>
          ))}
        </View>
        <Strip title="What they brought home" />
        <Pane style={{ padding: 8 }}>
          {v.mates.map((m, i) => (
            <T key={m.slot} style={st.p}>
              <T style={st.b}>{m.name}</T>: +{n(v.results.exp[i] || 0)} exp
              {v.results.levels[i] > m.level ? <T style={{ color: TH.feedGood }}>  (level {m.level} → {v.results.levels[i]})</T> : null}
            </T>
          ))}
          {v.results.gil ? <T style={st.p}>{n(v.results.gil)} gil</T> : null}
          {v.results.items.map(([id, count, name]) => (
            <View key={id} style={st.item}>
              {icon ? <Image source={{ uri: icon + id + '.png' }} style={st.icon} /> : null}
              <T style={st.p}>{name}{count > 1 ? ` x${count}` : ''}</T>
            </View>
          ))}
          <T style={[st.small, { marginTop: 6, color: TH.dim }]}>
            {v.applied ? 'EXP and gil are in your game. Depending on your storage settings, some items wait until your world starts again.'
              : 'Arrives in your game through the launcher. Items may go to the Ephemeral Moogle, XITrove or the delivery box.'}
          </T>
        </Pane>
        {v.story?.length ? (
          <>
            <Strip title="Field notes" />
            <Pane style={{ padding: 8 }}>
              {v.story.map((line, i) => <T key={i} style={[st.p, { marginBottom: 4 }]}>{line}</T>)}
            </Pane>
          </>
        ) : null}
        <Btn label="Back" onPress={close} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </Win>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 8, paddingBottom: 30 },
  gap: { marginTop: 10 },
  p: { fontSize: 14.5, lineHeight: 20 },
  b: { fontFamily: F.bold },
  small: { fontSize: 13, color: TH.ink },
  err: { color: TH.err, marginTop: 6 },
  link: { color: TH.link, fontFamily: F.semi },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 9, marginTop: 4 },
  heading: { fontSize: 17, fontFamily: TH.titleFont, color: TH.accent },
  choices: { marginBottom: 12, borderColor: TH.paneEdge, borderWidth: 1, overflow: 'hidden' },
  squadRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 8, borderBottomWidth: 1, borderBottomColor: TH.rowLine,
    borderLeftWidth: 3, borderLeftColor: 'transparent' },
  pickMate: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 },
  marked: { backgroundColor: TH.rowPressed, borderLeftColor: TH.accent },
  pressed: { opacity: 0.74 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 10, borderColor: TH.paneEdge,
    borderWidth: 1, padding: 3, backgroundColor: TH.paneBg },
  hour: { flexGrow: 1, flexBasis: 46, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 7,
    borderBottomWidth: 2, borderBottomColor: 'transparent', paddingTop: 2 },
  hourOn: { backgroundColor: TH.rowPressed, borderBottomColor: TH.accent },
  hourText: { fontSize: 14, color: TH.ink, fontFamily: F.semi, textAlign: 'center' },
  hourSelected: { color: TH.accent, fontFamily: F.bold },
  estimate: { fontSize: 14, color: TH.dim, marginVertical: 12 },
  review: { gap: 10 },
  fact: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6,
    borderBottomWidth: 1, borderBottomColor: TH.rowLine, padding: 12 },
  value: { fontFamily: F.bold, color: TH.accent },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  barBack: { height: 6, backgroundColor: TH.barBg, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: '#5bcbbb', borderTopWidth: 1, borderTopColor: '#c5fff2' },
  under: { paddingHorizontal: 12, paddingVertical: 11 },
  who: { flex: 1, fontFamily: F.bold, fontSize: 14.5 },
  left: { fontSize: 13, color: TH.dim, paddingRight: 6 },
  hint: { fontSize: 13, color: TH.dim },
  mate: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: TH.rowLine },
  camp: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 9,
    borderBottomWidth: 1, borderBottomColor: TH.rowLine, borderLeftWidth: 3, borderLeftColor: 'transparent' },
  tick: { width: 23, height: 23, borderRadius: 6, borderWidth: 1.5, borderColor: TH.dim, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: TH.chipOn, borderColor: TH.chipOnEdge },
  round: { borderRadius: 12 },
  pip: { width: 8, height: 8, borderRadius: 4, backgroundColor: TH.chipOnText },
  badge: { width: 52, height: 52, overflow: 'hidden', borderWidth: 1, borderRadius: 5 },
  replay: { gap: 6, marginBottom: 10 },
  summary: { borderWidth: 1, borderLeftWidth: 3, borderColor: '#bf9b61', paddingVertical: 8, paddingHorizontal: 10, marginBottom: 8, borderRadius: 4 },
  destination: { color: '#F4D795', fontFamily: F.bold, fontSize: 16 },
  totals: { color: '#E9ECF7', fontFamily: F.semi, fontSize: 13, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { borderWidth: 1, borderRadius: 4, overflow: 'hidden', borderColor: '#ac9167', flexBasis: '46%', minWidth: 122, flexGrow: 1, backgroundColor: '#0D1D3D' },
  caption: { color: '#E9ECF7', fontFamily: F.semi, fontSize: 13, paddingVertical: 5, paddingHorizontal: 7 },
  ordinal: { color: '#E6C477', fontFamily: F.bold, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  icon: { width: 20, height: 20 },
});
