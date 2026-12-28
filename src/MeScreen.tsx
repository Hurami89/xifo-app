// ME: your own characters, as the launcher synced them (pair the phone once with a code from the launcher).
// (2026-11-26) Only what a character has is shown: the gear it wears, the jobs it has levelled, the crafts it has raised.
import React, { useEffect, useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ART, Btn, C, F, Field, T, Win } from './ui';
import { LinearGradient } from 'expo-linear-gradient';
import { profileScene } from './scenery';
import { faceOf } from './faces';
import { Card, claim, Equip, ERA_JOBS, JOBS, jobLine, modeName, NATIONS, Pending, RACES, siteUrl } from './armory';
import { LINKS, setJSON } from './store';
import RecruitMerits from './RecruitMerits';
import GambitsButton from './GambitsScreen';
import SquadEditor from './SquadEditor';
import { GearGrid, GearHint, gearMateOf, gearWhoOf, useGear } from './GearEdit';

const SLOT_ORDER = [0, 1, 2, 3, 4, 9, 11, 12, 5, 6, 13, 14, 15, 10, 7, 8];
const SLOT_NAME: Record<number, string> = { 0: 'Main', 1: 'Sub', 2: 'Range', 3: 'Ammo', 4: 'Head', 9: 'Neck', 11: 'Ear', 12: 'Ear',
  5: 'Body', 6: 'Hands', 13: 'Ring', 14: 'Ring', 15: 'Back', 10: 'Waist', 7: 'Legs', 8: 'Feet' };
const MODE_ICON: Record<number, any> = { 1: ART.hc.iron, 2: ART.hc.steel, 3: ART.hc.silver, 4: ART.hc.random, 6: ART.hc.era };
const CRAFTS = ['Fishing', 'Woodworking', 'Smithing', 'Goldsmithing', 'Clothcraft', 'Leathercraft', 'Bonecraft', 'Alchemy', 'Cooking'];

export const ago = (t: number) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - t));
  if (s < 90) return 'just now';
  if (s < 5400) return `${Math.floor(s / 60)} minutes ago`;
  if (s < 129600) return `${Math.floor(s / 3600)} hours ago`;
  return `${Math.floor(s / 86400)} days ago`;
};
const hours = (s: number) => (s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);

/** Pairing with the launcher. `title=""`: without its own title line (inside a screen that has one already). */
export function PairBox({ onPaired, title = 'Pair this device' }: { onPaired: () => void; title?: string }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const go = async () => {
    setBusy(true);
    setNote('');
    const out = await claim(code.trim());
    setBusy(false);
    if (out.ok) onPaired();
    else setNote(out.error || 'That did not work.');
  };
  return (
    <Win title={title}>
      <T style={st.h}>See your characters and play on the go</T>
      <T style={st.p}><T style={st.b}>PS2, New 3DS or phone</T> · For a character made on The Hub, type <T style={st.b}>/say !app</T> in game or open xiforever.com/my-hub. The Hub syncs your characters for you.</T>
      <T style={st.p}><T style={st.b}>PC world</T> · On the launcher's Characters page choose <T style={st.b}>PAIR APP</T>, then <T style={st.b}>SYNC NOW</T> after pairing.</T>
      <T style={st.p}>Enter your private 6-character code within 10 minutes and tap Pair. To edit your squad, stay logged in and open Me → Squad.</T>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        <Field accessibilityLabel="Pairing code" boxStyle={{ flex: 1 }} value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="ABC234"
          maxLength={8} autoCapitalize="characters" onSubmitEditing={go} style={{ letterSpacing: 4, fontFamily: F.bold, fontSize: 20 }} />
        <Btn primary label={busy ? 'Pairing...' : 'Pair'} onPress={go} disabled={busy || code.trim().length < 6} />
      </View>
      {note ? <T style={st.err}>{note}</T> : null}
    </Win>
  );
}

export default function MeScreen({ gallery=false, wide=false, view = 'char', cards, pending, paired, loading, note, selectedName, select, reload, clearCards }: {
  wide?: boolean; gallery?: boolean; view?: 'char' | 'squad'; cards: Card[] | null; pending: Pending[]; paired: boolean; loading: boolean; note: string;
  selectedName?: string; select: (name: string) => void; reload: () => void; clearCards: () => void;
}) {
  useEffect(() => { reload(); }, [reload]);
  const pick = Math.max(0, cards?.findIndex(c => c.name === selectedName) ?? 0);
  if (!paired) {
    return <ScrollView contentContainerStyle={[st.wrap, wide && st.wrapWide]}><PairBox onPaired={reload} /></ScrollView>;
  }
  const c = cards && cards[Math.min(pick, cards.length - 1)];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[st.wrap, wide && st.wrapWide]} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      {note ? <T style={st.warn}>{note}</T> : null}
      {cards && cards.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.characters}>
          {cards.map((k, i) => (
            <Pressable key={k.name} accessibilityRole="button" accessibilityLabel={k.name} accessibilityState={{selected: i === pick}}
              onPress={() => select(k.name)} style={({pressed}) => [st.chip, i === pick && st.chipOn, pressed && st.pressed]}>
              <Image source={faceOf(k.race, k.face)} accessible={false} style={st.chipFace} />
              <T style={[st.chipName, i === pick && { color: C.chipOnText }]}>{k.name}</T>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {cards && !cards.length && (
        <Win title="No characters yet">
          <T style={st.p}>This device is paired. On The Hub, pull down here to refresh your characters. For a PC world, press <T style={st.b}>SYNC NOW</T> on the launcher's Characters page first.</T>
        </Win>
      )}
      {c && view === 'char' && <Profile wide={wide} gallery={gallery} c={c} pending={pending.filter((p) => p.char === c.name)} />}
      {c && view === 'squad' && <SquadPage key={c.name} c={c} />}
      {cards === null && !loading && <T style={st.warn}>Pull down to load your characters.</T>}
      <View style={st.manage}>
        <Btn small label="Refresh" onPress={reload} style={st.action} />
        <Btn small label="Unpair this device" style={st.action} onPress={() => {
          const go = async () => { await setJSON('armory.phone', ''); await setJSON('armory.me', null); clearCards(); };
          if (Platform.OS === 'web') {
            if (typeof window !== 'undefined' && window.confirm('Unpair this device? You can pair it again with a new code.')) return go();
            return;
          }
          Alert.alert('Unpair', 'Forget the launcher on this phone? You can pair again with a new code.', [{ text: 'Cancel' }, { text: 'Unpair', style: 'destructive', onPress: go }]);
        }} />
      </View>
    </ScrollView>
  );
}

/** An item's 32x32 icon, from the hub (xiforever.com/armory/i/<id>.png, cached there). Nothing if it has none. */
export function ItemIcon({ id, base, size = 32 }: { id?: number; base: string; size?: number }) {
  const [bad, setBad] = useState(false);
  if (!id || bad) return <View style={[st.icon, { width: size, height: size }, st.iconEmpty]} />;
  return <Image source={{ uri: `${base}/armory/i/${id}.png` }} onError={() => setBad(true)}
    style={[st.icon, { width: size, height: size }]} resizeMode="contain" />;
}

function ProfilePanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Win title="" style={st.panel} bodyStyle={st.panelBody}>
      <T accessibilityRole="header" style={st.sectionTitle}>{title}</T>
      {children}
    </Win>
  );
}

function Equipment({ equip, base, compact = false }: { equip: Equip[]; base: string; compact?: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  const ordered = new Map(equip.map(item => [item.slot, item]));
  const singleColumn = width < 360 || fontScale > 1.25;
  return (
    <View style={st.equip}>
      {SLOT_ORDER.map(slot => {
        const item = ordered.get(slot);
        if (!item) return null;
        return (
          <View key={slot} style={[st.slot, singleColumn && st.slotFull]}>
            <View style={st.slotIn}>
              <ItemIcon id={item.id} base={base} size={compact ? 28 : 32} />
              <View style={st.fill}>
                <T style={st.slotName}>{SLOT_NAME[slot]}</T>
                <T style={st.slotItem}>{item.name}</T>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function Profile({ c, pending, wide=false, gallery=false }: { c: Card; pending: Pending[]; wide?:boolean; gallery?:boolean }) {
  const [base, setBase] = useState(LINKS.website);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  const [race, sex] = RACES[c.race] || ['Hume', 'Male'];
  const hasEquipment = c.equip.some(item => SLOT_ORDER.includes(item.slot));
  // the four optional jobs (DNC, SCH, GEO, RUN) only when the character plays them: a job never touched stays out
  const jobs = JOBS.filter((j, i) => c.jobs[j] && (i < ERA_JOBS.length || c.jobs[j] > 1 || c.mjob === i + 1));
  const crafts = CRAFTS.map(k => ({ k, skill: (k === 'Fishing' ? c.fishing : c.crafts[k])?.skill || 0 })).filter(x => x.skill > 0);
  const open = async () => Linking.openURL((await siteUrl()) + c._link).catch(() => {});
  const gear = useGear(c.name);
  const self = gearWhoOf(gear.view, 0);
  const split = wide && !!(jobs.length || crafts.length) && !!(hasEquipment || self);
  const scene = gallery && C.name === 'dark';
  const metrics = [
    ...(c.rank ? [{ label: 'Rank', value: c.rank }] : []),
    ...(c.hp ? [{ label: 'HP', value: c.hp }, { label: 'MP', value: c.mp }] : []),
    { label: 'Gil', value: c.gil },
  ];

  return (
    <>
      <Win title="" style={st.hero} bodyStyle={[st.heroBody, wide && st.heroWide]}>
        {scene && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={profileScene} accessible={false} style={[StyleSheet.absoluteFill, st.scenery]} resizeMode="cover" />
          <LinearGradient colors={['rgba(6,17,37,.85)', 'rgba(6,17,37,.62)', '#0C1C31']}
            start={{x:0,y:0}} end={{x:0.85,y:1}} style={StyleSheet.absoluteFill} />
        </View>}
        <View style={[st.identity, wide && st.identityWide]}>
          <View style={st.portrait}>
            <Image source={faceOf(c.race, c.face)} accessible={false} style={[st.face, wide && st.faceWide]} />
            {c.hardcore && MODE_ICON[c.hardcore.mode] ? (
              <Image accessible={false} source={c.hardcore.mode === 6 && c.hardcore.plus ? ART.hc.eraPlus : MODE_ICON[c.hardcore.mode]} style={st.mode} />
            ) : null}
          </View>
          <View style={st.fill}>
            <T accessibilityRole="header" style={[st.name, wide && st.nameWide]}>{c.name}</T>
            <T style={st.sub}>{race} {sex} · {NATIONS[c.nation]}</T>
            <View style={st.jobLine}>
              <T style={st.job}>{jobLine(c)}</T>
              {c.hardcore && modeName(c.hardcore) ? <T style={st.tagHc}>{modeName(c.hardcore)}{c.hardcore.dead ? ' · fallen' : ''}</T> : null}
            </View>
          </View>
        </View>
        <View style={st.profileStats}>
          {metrics.map(({label, value}) => (
            <View style={st.attribute} key={label}>
              <T style={st.attrName}>{label}</T>
              <T style={st.attrValue}>{value?.toLocaleString() ?? '—'}</T>
            </View>
          ))}
        </View>
        <T style={st.facts}>{c.quests} quests · {c.titles} titles · {c.keyitems} key items · {hours(c.playtime)} played</T>
        {pending.some(p => p.count || p.tetra) ? (
          <T style={st.info}>Queued rewards arrive when your world starts. If it is running, have everyone log out, press STOP in the launcher, wait for shutdown, then press PLAY.</T>
        ) : null}
        {pending.some(p => p.count) ? (
          <T style={st.info}>{pending.reduce((n, p) => n + p.count, 0)} catch(es) from this phone are waiting.</T>
        ) : null}
        {pending.some(p => p.tetra) ? (
          <T style={st.info}>Tetra Master: {pending.reduce((n, p) => n + (p.tetra?.gil || 0), 0).toLocaleString('en-US')} gil
            {pending.some(p => p.tetra?.upgrades.length) ? ' and class-ups' : ''} from this phone are queued.</T>
        ) : null}
        <View style={st.profileActions}>
          <Btn small primary wrap label="Open my page" onPress={open} style={st.action} />
          <T style={st.vis}>{c.world ? c.world + ' · ' : ''}{c._vis === 'public' ? 'Everyone can see it' : c._vis === 'link' ? 'Only people with the link' : 'Hidden'} · synced {ago(c._synced)}</T>
        </View>
      </Win>
      <View style={split && st.split}>
        <View style={split && st.gearColumn}>
          <ProfilePanel title="Equipment">
            {gear.view && self ? (
              <>
                <T style={st.tapNote}>Tap a slot to change it. The game puts it on.</T>
                <GearGrid char={c.name} who={self} view={gear.view} onView={gear.setView}
                  icon={(id, size) => <ItemIcon id={id} base={base} size={size} />} />
              </>
            ) : hasEquipment ? <Equipment equip={c.equip} base={base} />
              : <T style={st.none}>Nothing equipped at the last sync.</T>}
            {gear.view && !gear.view.char ? <GearHint char={c.name} /> : null}
          </ProfilePanel>
        </View>
        <View style={split && st.progressColumn}>
          {!!jobs.length && (
            <ProfilePanel title="Jobs">
              <View style={st.jobs}>
                {jobs.map(j => (
                  <View key={j} style={[st.jobBox, c.jobs[j] >= 75 && st.jobMax, j === JOBS[c.mjob-1] && st.jobMain]}>
                    <T style={st.jobName}>{j}</T>
                    <T style={st.jobLv}>{c.jobs[j]}</T>
                  </View>
                ))}
              </View>
            </ProfilePanel>
          )}
          {!!crafts.length && (
            <ProfilePanel title="Crafts & Fishing">
              {crafts.map(({ k, skill }) => (
                <View key={k} style={st.craft}>
                  <T style={st.craftName}>{k}</T>
                  <View style={st.bar}><View style={[st.barFill, { width: `${Math.min(100, skill)}%` }]} /></View>
                  <T style={st.craftVal}>{skill.toFixed(1)}</T>
                </View>
              ))}
            </ProfilePanel>
          )}
        </View>
      </View>
    </>
  );
}

/** (2.0) Me > Squad: every squad mate with job, support job, role and the gear they wear, slot by slot. */
export function SquadPage({ c }: { c: Card }) {
  const [base, setBase] = useState(LINKS.website);
  useEffect(() => { siteUrl().then(setBase).catch(() => {}); }, []);
  const gear = useGear(c.name);          // (2026-12-15) gear changes for the mates too
  return (
    <>
      <SquadEditor key={c.name} char={c.name} />
      <GambitsButton char={c.name} />
      <Win title="Last synced squad" style={{ marginBottom: 12 }}>
        <T style={st.p}>{c.squad.length ? 'Levels, appearance and equipment reflect your last sync. Recent squad changes may appear here later.' : 'No mates were saved at the last sync. Your live squad above shows current changes.'}</T>
      </Win>
      {c.squad.map((m) => {
        const hasEquipment = m.equip.some(item => SLOT_ORDER.includes(item.slot));
        const mine = gearMateOf(gear.view, m.name);
        return (
          <Win key={m.name} title="" style={st.panel} bodyStyle={st.panelBody}>
            <View style={st.squadIdentity}>
              <Image source={faceOf(m.race, m.face)} accessible={false} style={st.squadFace} />
              <View style={{ flex: 1 }}>
                <T style={st.squadName}>{m.name}</T>
                <T style={st.job}>{JOBS[m.mjob - 1]}{m.level}{m.sjob ? `/${JOBS[m.sjob - 1]}` : ''}</T>
                <T style={st.sub}>{(RACES[m.race] || ['Hume'])[0]}{m.role ? ` · ${m.role}` : ''}</T>
              </View>
            </View>
            {gear.view && mine ? (
              <View style={{ marginTop: 8 }}>
                <GearGrid char={c.name} who={mine} view={gear.view} onView={gear.setView} size={28}
                  icon={(id, size) => <ItemIcon id={id} base={base} size={size} />} />
              </View>
            ) : hasEquipment ? (
              <Equipment equip={m.equip} base={base} compact />
            ) : <T style={st.none}>Nothing equipped.</T>}
          </Win>
        );
      })}
      {/* (2026-12-10) this character's recruits (bot players that belong to it) and their merits */}
      <RecruitMerits char={c.name} />
    </>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 14, paddingBottom: 28 },
  wrapWide: { padding: 22, paddingBottom: 36 },
  fill: { flex: 1, minWidth: 0 },
  h: { fontFamily: F.bold, fontSize: 18, color: C.accent, marginBottom: 6 },
  p: { fontSize: 14.5, lineHeight: 21, marginBottom: 3 },
  b: { fontFamily: F.bold },
  err: { color: C.err, marginTop: 6 },
  warn: { color: C.onWall, textShadowColor: C.onWallShadow, textShadowRadius: 3, textAlign: 'center', marginBottom: 8 },
  info: { backgroundColor: C.noteBg, borderWidth: 1, borderColor: C.noteEdge, borderRadius: 7,
    padding: 8, marginTop: 8, fontSize: 13, color: C.noteText },
  characters: { gap: 8, paddingBottom: 12 },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 4, paddingRight: 14,
    backgroundColor: C.chipBg, borderRadius: 9, borderWidth: 1, borderColor: C.chipEdge },
  chipOn: { backgroundColor: C.chipOn, borderColor: C.chipOnEdge },
  chipFace: { width: 36, height: 34, borderRadius: 5 },
  chipName: { fontFamily: F.bold, fontSize: 14, color: C.chipText },
  pressed: { opacity: 0.78 },
  hero: { marginBottom: 14, borderRadius: 14, borderColor: C.heroEdge },
  heroBody: { padding: 14 },
  heroWide: { padding: 20 },
  scenery: { width: '100%', height: '100%' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identityWide: { gap: 18 },
  portrait: { padding: 3, borderWidth: 1, borderColor: C.accent, backgroundColor: C.boxBg, borderRadius: 12 },
  face: { width: 68, height: 64, borderRadius: 8 },
  faceWide: { width: 94, height: 88 },
  mode: { position: 'absolute', right: -4, bottom: -3, width: 26, height: 26 },
  name: { fontFamily: C.titleFont, fontSize: 24, color: C.accent },
  nameWide: { fontSize: 32 },
  sub: { color: C.dim, fontSize: 13.5, lineHeight: 19 },
  jobLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginTop: 5 },
  job: { fontFamily: F.bold, fontSize: 16 },
  tagHc: { color: C.hardcore, borderWidth: 1, borderColor: C.hcEdge, backgroundColor: C.hcBg,
    fontFamily: F.bold, fontSize: 12, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  profileStats: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 14, padding: 5,
    backgroundColor: C.paneBg, borderRadius: 9, borderWidth: 1, borderColor: C.rowLine },
  attribute: { flexGrow: 1, flexBasis: 57, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 6 },
  attrName: { fontFamily: F.semi, color: C.dim, fontSize: 11.5 },
  attrValue: { fontFamily: F.bold, fontSize: 17, fontVariant: ['tabular-nums'], textAlign: 'center' },
  facts: { color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 10 },
  profileActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 },
  action: { minHeight: 44 },
  vis: { fontSize: 12.5, color: C.dim, flexGrow: 1, flexBasis: 140 },
  split: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  gearColumn: { flex: 1.18, minWidth: 0 },
  progressColumn: { flex: 1, minWidth: 0 },
  panel: { marginBottom: 14, borderRadius: 12, borderColor: C.paneEdge },
  panelBody: { padding: 13 },
  sectionTitle: { fontFamily: C.titleFont, fontSize: 18, color: C.accent, marginBottom: 9 },
  equip: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  slot: { width: '50%', padding: 3 },
  slotFull: { width: '100%' },
  slotIn: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 56,
    backgroundColor: C.paneBg, borderRadius: 7, borderWidth: 1, borderColor: C.rowLine, padding: 6 },
  none: { color: C.dim, fontSize: 14, padding: 4 },
  icon: { borderRadius: 3 },
  iconEmpty: { backgroundColor: C.line, opacity: 0.35 },
  slotName: { fontSize: 10.5, color: C.dim, letterSpacing: 0.5 },
  slotItem: { fontFamily: F.semi, fontSize: 13, lineHeight: 17 },
  tapNote: { fontSize: 12.5, color: C.dim, paddingBottom: 6 },
  jobs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  jobBox: { minWidth: 47, flexBasis: '14%', alignItems: 'center', backgroundColor: C.paneBg,
    borderWidth: 1, borderColor: C.rowLine, borderRadius: 7, paddingHorizontal: 4, paddingVertical: 6 },
  jobMax: { borderColor: C.maxEdge },
  jobMain: { backgroundColor: C.maxBg, borderColor: C.accent },
  jobName: { fontSize: 11.5, color: C.dim },
  jobLv: { fontFamily: F.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  craft: { flexDirection: 'row', alignItems: 'center', minHeight: 34, gap: 9,
    paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  craftName: { flexBasis: '36%', fontSize: 13.5 },
  craftVal: { minWidth: 40, fontFamily: F.bold, fontSize: 13.5, fontVariant: ['tabular-nums'], textAlign: 'right' },
  bar: { flex: 1, height: 6, backgroundColor: C.barBg, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: C.barFill },
  squadIdentity: { flexDirection: 'row', gap: 11, alignItems: 'center', marginBottom: 8 },
  squadFace: { width: 64, height: 60, borderRadius: 8, borderWidth: 1, borderColor: C.paneEdge },
  squadName: { fontFamily: C.titleFont, fontSize: 20, color: C.accent },
  manage: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 },
});
