// Ventures plays the hub plan on the existing 240 × 126 stage. Fishing shares the portrait helpers below.
import React, { useMemo, useState } from 'react';
import { Image, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import { FRAME, PARTY, PARTY_H, PARTY_W, SCENES, SCENE_H, SCENE_W } from './art';
import { HAIR_TONES, MASK_ROW, MASK_ROWS, MATE_COLS, MATE_F, MATE_FROWS, MATE_MASK, MATE_POSE, MATE_SHEET, NECK, RACE_FIT, RACE_LOOK,
  SKIN_TONES } from './mate_art';
import { GEN_COLS, GEN_CX, GEN_FH, GEN_FOOT, GEN_FROWS, GEN_FW, GEN_POSE, GEN_SHEET, GEN_TALL } from './gen_art';
import type { Camp, CampMob, Ev, PartyMember, VMate } from './api';
import { F } from '../ui';
import { JOBS } from '../armory';
import { opponent, jobColor } from './visuals';
import { LinearGradient } from 'expo-linear-gradient';
import { timeOfDay, TimeOfDay, vanaNow } from '../fishing/vanatime';

import { stateAt, type Phase } from './timeline';
import { actionFor, beats, clamp, ENEMY, formation, isCast, isShot, isSupport, position, smooth, stride } from './motion';
import { Air, attackColor, Chain, Charge, Fire, Halo, Shimmer, Strike } from './Effects';
import { CampHud, Toast } from './CampHud';
import { usePlayback } from './playback';
export { stateAt, type Phase } from './timeline';
export const STAGE_RATIO = SCENE_W / SCENE_H;
// CSS image-rendering is inherited by React Native Web's nested image layers.
export const pixelArt = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as any) : {};
const CASTERS = new Set(['WHM', 'BLM', 'RDM', 'SMN', 'BRD', 'SCH', 'GEO']);
// (2026-11-25) the light of the Vana'diel hour outdoors; caves, towers and halls keep their own light
const INDOOR = new Set(['korroloka', 'gusgen', 'oztroja', 'ssg', 'crawlers', 'garlaige', 'gustav', 'onzozo', 'kuftal', 'krt', 'boyahda',
  'ifrits', 'den', 'aydeewa']);
const TINT: Record<TimeOfDay, [string, string] | null> = {
  dawn: ['rgba(120,70,160,0.22)', 'rgba(255,150,90,0.18)'], day: null,
  dusk: ['rgba(110,40,120,0.28)', 'rgba(255,110,60,0.22)'], night: ['rgba(6,10,40,0.38)', 'rgba(10,20,64,0.26)'],
};
/** Kaza's hero for this mate: men Aeodin or Dario, women Kayame or Lazulai (by face); Elvaan women Kayame (her long
 * ears), Mithra Lazulai. */
function heroFor(race: number, face: number): string {
  const [r, sex] = RACE_LOOK[race] || RACE_LOOK[1];
  if (r === 'elvaan' && sex === 'f') return 'Kayame';
  if (r === 'mithra') return 'Lazulai';
  const pick = Math.floor(face / 2) % 2;
  return sex === 'm' ? (pick ? 'Dario' : 'Aeodin') : (pick ? 'Lazulai' : 'Kayame');
}

const INK = '#181418';
// his heroes at their own 64 px (2026-11-25 v2), drawn as tall as v1's 40 px at 0.85 were, so the camps still fit
const MATE_SCALE = (40 * 0.85) / 64;
// what each job does in a fight: swing a weapon, thrust (fists, lance, puppet, claws), shoot, or cast
const THRUST = new Set(['DNC', 'MNK', 'DRG', 'PUP', 'BST']);
const SHOOT = new Set(['RNG', 'COR']);

/** The mate frame for one of the old 10 poses (FRAME, used by the party sprites and the fishing scene). A job with a
 * generated sheet (`gen`) is played more slowly: its frames are whole drawings, not in-betweens, and flicker when rushed. */
export function mateFrame(old: number, job = 'WAR', step = 0, gen = !!GEN_SHEET[job]): number {
  const P = MATE_POSE;
  const attack = CASTERS.has(job) ? P.cast : THRUST.has(job) ? P.thrust : SHOOT.has(job) ? P.shoot : P.swing;
  switch (old) {
    case FRAME.idle0: case FRAME.idle1: return P.idle[[0, 1, 2, 1][Math.floor(step / (gen ? 3 : 1)) % 4]];
    case FRAME.walk0: case FRAME.walk1: return P.walk[[0, 1, 2, 1][Math.floor(step / (gen ? 2 : 1)) % 4]];
    case FRAME.atk0: return attack[0];
    case FRAME.atk1: return attack[attack.length - 1];
    case FRAME.cast: return P.cast[Math.floor(step / (gen ? 3 : 1)) % 2];
    case FRAME.hurt: return P.hurt[0];
    case FRAME.sit: return P.sit[0];
    case FRAME.win: return P.win[Math.floor(step / (gen ? 3 : 1)) % 2];
  }
  return P.idle[0];
}

/** One horizontal slice (rows y0..y1) of one frame of a sheet, sized sx by sy, centred on cx with its bottom on `bottom`
 * (grid pixels). Used to give each race its build: the head and the body are sized apart. */
function Slice({ src, frame, row = 0, rows = 1, y0, y1, sx, sy, cx, bottom, P, tint }: {
  src: any; frame: number; row?: number; rows?: number; y0: number; y1: number; sx: number; sy: number; cx: number;
  bottom: number; P: number; tint?: string;
}) {
  const fw = MATE_F * sx * P;
  const fh = MATE_F * sy * P;
  const h = (y1 - y0) * sy * P;
  const col = frame % MATE_COLS;
  const frow = Math.floor(frame / MATE_COLS);
  return (
    <View style={{ position: 'absolute', left: Math.round(cx * P - fw / 2), top: Math.round(bottom * P - h), width: Math.ceil(fw),
      height: Math.ceil(h), overflow: 'hidden' }}>
      <Image source={src} fadeDuration={0} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: -col * fw, top: -((row * MATE_FROWS + frow) * fh) - y0 * sy * P,
        width: fw * MATE_COLS, height: fh * MATE_FROWS * rows, ...(tint ? { tintColor: tint } : null) }} />
    </View>
  );
}

// (2026-11-26) Jobs that have a generated sheet (gen_art.ts, art/gen_mates.py) are drawn from it: the job has a file
// for every race look, so there is nothing to tint or rebuild. A job without one stays Kaza's.
const GEN_SCALE = 31 / GEN_TALL;          // a Hume stands 31 grid pixels tall, about as tall as Kaza's heroes
/** For each of the 22 mate frames (MATE_POSE): [the generated sheet's frame, squash, steps back]. */
const GEN_OF: [number, number, number][] = [];
{
  const put = (from: number[], to: number[], squash = 1, back = 0) =>
    from.forEach((f, k) => { GEN_OF[f] = [to[Math.min(k, to.length - 1)], squash, back]; });
  put(MATE_POSE.idle, GEN_POSE.idle);
  put(MATE_POSE.walk, GEN_POSE.walk);
  put(MATE_POSE.swing, GEN_POSE.attack);
  put(MATE_POSE.thrust, GEN_POSE.attack);
  put(MATE_POSE.shoot, GEN_POSE.attack);
  put(MATE_POSE.cast, GEN_POSE.ability);                  // a mage's attack is its spell
  put(MATE_POSE.win, GEN_POSE.ability);
  put(MATE_POSE.hurt, GEN_POSE.hurt);
  put(MATE_POSE.evade, [GEN_POSE.idle[0]], 1, 5);         // the sheets have no dodge: a step back
  put(MATE_POSE.sit, [GEN_POSE.idle[1]], 0.82);           // nor a seat: hunkered down
}

/** A squad mate from its job's generated sheet: the file of its race look, sized by its race. `frame` is one of the 22
 * mate frames, as for Kaza's heroes. */
function GenMate({ m, frame, x, y, P }: { m: Extract<Member, { kind: 'mate' }>; frame: number; x: number; y: number; P: number }) {
  const look = RACE_LOOK[m.race] || RACE_LOOK[1];
  const looks = GEN_SHEET[m.job];
  const src = looks[Math.max(0, Math.min(looks.length - 1, (m.race | 0) - 1))];
  const [f, squash, back] = GEN_OF[frame] || GEN_OF[0];
  const sx = GEN_SCALE * look[2] * P;                     // screen pixels for one of the frame's pixels
  const sy = sx * squash;
  const fw = Math.round(GEN_FW * sx);
  const fh = Math.round(GEN_FH * sy);
  return (
    <View style={{ position: 'absolute', left: Math.round((x - back) * P - GEN_CX * fw / GEN_FW), top: Math.round(y * P - GEN_FOOT * fh / GEN_FH),
      width: Math.ceil(fw), height: Math.ceil(fh), overflow: 'hidden' }}>
      <Image source={src} fadeDuration={0} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: -(f % GEN_COLS) * fw, top: -Math.floor(f / GEN_COLS) * fh,
        width: fw * GEN_COLS, height: fh * GEN_FROWS }} />
    </View>
  );
}

/** A squad mate as in the game. A job with a generated sheet: the picture of the mate's race look in that job
 * (GenMate). Any other job: Kaza's hero (KazaMate). */
function Mate(p: { m: Extract<Member, { kind: 'mate' }>; frame: number; x: number; y: number; P: number }) {
  return GEN_SHEET[p.m.job] ? <GenMate {...p} /> : <KazaMate {...p} />;
}

/** Show the same race and job as the selected mate in the camp preview. */
export function MatePortrait({ mate, size = 40 }: { mate: VMate; size?: number }) {
  return <Mate m={{ kind: 'mate', race: mate.race, face: mate.face, job: JOBS[mate.job - 1] || 'WAR', weapon: mate.weapon || 0 }}
    frame={0} x={21} y={39} P={size / 44} />;
}

/** Kaza's hero in the job's outfit, with the character's own hair colour (by face) and race: skin, build (Taru short
 * and round, Elvaan long, Galka broad and big), Elvaan ears, Mithra ears and tail, Galka tail. */
function KazaMate({ m, frame, x, y, P }: { m: Extract<Member, { kind: 'mate' }>; frame: number; x: number; y: number; P: number }) {
  const [race, sex] = RACE_LOOK[m.race] || RACE_LOOK[1];
  const face = Math.max(0, Math.min(15, m.face | 0));
  const key = `${heroFor(m.race, face)}_${m.job}`;
  const sheet = MATE_SHEET[key] ? key : 'Aeodin_WAR';
  const hair = (HAIR_TONES[race] || HAIR_TONES.hume)[face];
  const skin = SKIN_TONES[race] || SKIN_TONES.hume;
  const [hx, hy, bx, by] = (RACE_FIT[race] || RACE_FIT.hume).map((v) => v * MATE_SCALE);
  const neck = (NECK[sheet] || [])[frame] ?? 29;
  const feet = y + 5 * by;                          // his frames have ~5 rows under the feet
  const headBottom = feet - (MATE_F - neck) * by;
  const layers: [any, number | null, string | undefined][] = [[MATE_SHEET[sheet], null, undefined]];
  const mask = (name: string, tint: string) => layers.push([MATE_MASK[sheet], MASK_ROW[name], tint]);
  if (race === 'mithra' || race === 'galka') {
    mask('tail_ink', INK);
    mask('tail', race === 'galka' ? skin[2] : hair[2]);
  }
  for (let i = 0; i < 4; i++) mask(`hair${i}`, hair[i]);
  for (let i = 0; i < 4; i++) mask(`skin${i}`, skin[i]);
  if (race === 'elvaan' && sex === 'm') { mask('elf_ink', INK); mask('elf_ear', skin[1]); }
  if (race === 'mithra') { mask('cat_ink', INK); mask('cat_ears', hair[1]); }
  return (
    <>
      {layers.map(([src, row, tint], i) => (
        <Slice key={'b' + i} src={src} frame={frame} row={row ?? 0} rows={row == null ? 1 : MASK_ROWS} y0={neck} y1={MATE_F}
          sx={bx} sy={by} cx={x} bottom={feet} P={P} tint={tint} />
      ))}
      {layers.map(([src, row, tint], i) => (
        <Slice key={'h' + i} src={src} frame={frame} row={row ?? 0} rows={row == null ? 1 : MASK_ROWS} y0={0} y1={neck}
          sx={hx} sy={hy} cx={x} bottom={headBottom} P={P} tint={tint} />
      ))}
    </>
  );
}

/** A character as Kaza's hero in its job, with its own hair, skin and build, for other screens: the fishing scene's
 * angler (always his: the rod is held where his heroes' hands are, and the generated sheets carry weapons and pets).
 * job = the game's job number (1 WAR .. 18 PUP); x, y = the feet, in 240-wide grid pixels. */
export function MateFigure({ race, face, job, frame, x, y, P }: { race: number; face: number; job: number; frame: number; x: number;
  y: number; P: number }) {
  const j = JOBS[job - 1] || 'WAR';
  return <KazaMate m={{ kind: 'mate', race, face, job: j, weapon: 0 }} frame={mateFrame(frame, j, Math.floor(Date.now() / 300), false)}
    x={x} y={y} P={P} />;
}

export type Member = { kind: 'mate'; race: number; job: string; face: number; weapon: number } | { kind: 'party'; idx: number; job: string };

export function membersOf(mates: VMate[], party: PartyMember[]): Member[] {
  const out: Member[] = mates.map((m) => ({ kind: 'mate', race: m.race, job: JOBS[m.job - 1] || 'WAR', face: m.face || 0,
    weapon: m.weapon || 0 }));
  party.forEach((p, i) => {
    let h = 0;
    for (const ch of p.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    // (2026-11-27, Hurami: the party members a venture recruits were Kaza's small party sprites, smaller than the squad)
    // drawn with the same generated job sprites as your mates, in their own race (from the hub; else one by name)
    if (GEN_SHEET[p.job]) {
      const race = p.race >= 1 && p.race <= 8 ? p.race : 1 + (h % 8);
      out.push({ kind: 'mate', race, job: p.job, face: h % 16, weapon: 0 });
    } else {
      out.push({ kind: 'party', idx: (h + i) % Math.max(1, PARTY.length), job: p.job });
    }
  });
  return out.slice(0, 6);
}

function Sheet({ src, fw, fh, frames, frame, x, y, P, scale = 1, o = 1, fit }: {
  src: any; fw: number; fh: number; frames: number; frame: number; x: number; y: number; P: number; scale?: number; o?: number; fit?: { x: number; y: number };
}) {
  const w = Math.round(fw * scale * P);
  const h = Math.round(fh * scale * P);
  return (
    <View style={{ position: 'absolute', left: Math.round(x * P - (fit?.x ?? fw / 2) * w / fw), top: Math.round(y * P - (fit?.y ?? fh) * h / fh), width: w, height: h,
      overflow: 'hidden', opacity: o }}>
      <Image source={src} fadeDuration={0} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: -frame * w, top: 0, width: w * frames, height: h }} />
    </View>
  );
}

type ActorProps = { member: Member; x: number; y: number; P: number; frame: number; pose: number };
const Actor = React.memo(function Actor({ member, x, y, P, frame, pose }: ActorProps) {
  return member.kind === 'mate'
    ? <Mate m={member} frame={pose} x={x} y={y} P={P} />
    : <Sheet src={PARTY[member.idx] || PARTY[0]} fw={PARTY_W} fh={PARTY_H} frames={10}
        frame={frame} x={x} y={y} P={P} />;
});

export const EnemyPortrait = React.memo(function EnemyPortrait({ mob, scene, size = 40 }: { mob: CampMob; scene: string; size?: number }) {
  const art = opponent(mob, scene);
  const scale = (size - 4) / Math.max(art.fit.w, art.fit.h);
  return <View pointerEvents="none" style={{ width: size, height: size, overflow: 'hidden' }}>
    <Sheet {...art} scale={scale} P={1} frames={4} frame={0} x={size / 2} y={(size + art.fit.h * scale) / 2} />
  </View>;
});
function targetOf(event: Ev | null, camps: Record<string, Camp>, camp?: Camp) {
  return event ? (event.c ? camps[event.c] : camp)?.mobs[event.m ?? 0] : undefined;
}

type StageProps = {
  camps: Record<string, Camp>; events: Ev[]; sec: number; over: boolean; mates: VMate[]; party: PartyMember[];
  still?: Phase; label?: string; active?: boolean; preview?: boolean; snapshot?: ReturnType<typeof stateAt>;
};

export default function Stage({ camps, events, sec, over, mates, party, still, label, active = true, preview, snapshot }: StageProps) {
  const [box, setBox] = useState(0);
  const P = box / SCENE_W;
  const st = useMemo(() => snapshot ?? stateAt(events, sec, over), [snapshot, events, sec, over]);
  const phase = still || st.phase;
  const { time, running, reduced } = usePlayback(!!box && active && !still);
  const team = useMemo(() => formation(membersOf(mates, st.joined ? party : [])), [mates, party, st.joined]);
  const camp = camps[st.camp] || Object.values(camps)[0];
  const sceneId = camp?.scene || 'ronfaure';
  const scene = SCENES[sceneId] || SCENES.ronfaure;
  const indoors = INDOOR.has(sceneId);
  const now = Math.floor(Date.now() / 1000) * 1000;
  const tod = indoors ? 'day' : timeOfDay(vanaNow(now).hour);
  const tint = TINT[tod];
  // Each parent update supplies a fresh server timestamp. Interpolate only the short visual tail
  // of a recorded event, never future rewards or the membership list.
  const sync = useMemo(() => ({ sec, ms: Date.now() }), [sec, events]);
  const age = st.last ? sync.sec - st.last.t + (running ? clamp((Date.now() - sync.ms) / 1000) : 0) : Infinity;
  const ending = phase !== 'home' && phase !== 'road' && age >= 0 && age < 1.85;
  const recent = phase !== 'home' && phase !== 'road' && age >= 0 && age < 4.8 ? st.last : null;
  const mob = phase === 'fight' ? targetOf(st.fighting, camps, camp) : undefined;
  const fallen = ending ? targetOf(st.last, camps, camp) : undefined;
  const fight = !!mob && !ending;
  const seconds = still ? (sec % 2 > 1 ? 0.11 : 0) : reduced ? 0 : time;
  const { at, counter } = beats(team.length, seconds);
  const striking = fight && (!reduced || !!still);
  const teamPhase = phase === 'fight' && !mob && !ending ? 'rest' : phase;
  const front = position(0, team.length, teamPhase, st.roadT);
  const actors = team.map(({ m, i }, slot) => {
    const place = position(slot, team.length, teamPhase, st.roadT);
    const { dt: beat, turn } = at(slot);
    const dt = striking ? beat : Infinity;
    const action = actionFor(m, turn, team.length === 1);
    const cast = isCast(action);
    const shot = isShot(action);
    const color = attackColor(action, m.job, turn);
    const point = stride(action, dt, place, m.job);
    const step = Math.floor(seconds * 8) + i * 3;
    let frame: number = Math.floor(step / 3) % 2 ? FRAME.idle1 : FRAME.idle0;
    let pose: number | undefined;
    if (teamPhase === 'road') {
      frame = step % 4 < 2 ? FRAME.walk0 : FRAME.walk1;
    } else if (teamPhase === 'rest') {
      frame = FRAME.sit;
    } else if (teamPhase === 'home') {
      frame = ((step + i) % 21) < 13 ? FRAME.win : FRAME.idle0;
    } else if (slot === 0 && striking && counter >= 0 && counter < 0.39) {
      const dodge = m.job === 'NIN';
      point.x -= Math.sin(Math.PI * counter / 0.39) * (dodge ? 3 : 4);
      frame = FRAME.hurt;
      pose = dodge ? MATE_POSE.evade[0] : MATE_POSE.hurt[0];
    } else if (cast && dt >= -0.96 && dt < 0.21) {
      frame = FRAME.cast;
      pose = MATE_POSE.cast[dt < -0.43 ? 0 : 1];
    } else if (!cast && dt >= -0.55 && dt < 0.48) {
      const attack = shot ? MATE_POSE.shoot : action === 'jump' || action === 'pierce' || action === 'double'
        ? MATE_POSE.thrust : MATE_POSE.swing;
      const release = shot ? (action === 'shot' ? -0.21 : -0.36) : -0.07;
      frame = dt < release ? FRAME.atk0 : FRAME.atk1;
      const walking = !shot && (dt < -0.27 || dt > 0.32) && slot > 0 && action !== 'jump';
      if (walking) frame = step % 4 < 2 ? FRAME.walk0 : FRAME.walk1;
      else pose = attack[dt < release ? 0 : dt < 0.11 || (action === 'double' && dt < 0.26) ? 1 : 2];
    }
    const advancing = !cast && !shot && dt > -0.56 && dt < 0.66;
    const reach = advancing ? smooth((dt + 0.56) / 0.5) * (1 - smooth((dt - 0.14) / 0.52)) : 0;
    return { m, i, slot, frame, pose: pose ?? mateFrame(frame, m.job, step), ...point, action, color, dt,
      ground: place.y + (ENEMY.y - place.y) * reach, depth: advancing ? 130 : point.y };
  });
  const hit = actors.some(({ dt, action }) => !isSupport(action) && (dt >= 0 && dt < 0.15 || action === 'double' && dt >= 0.2 && dt < 0.33));
  const rush = striking ? smooth((counter + 0.4) / 0.38) * (1 - smooth((counter - 0.06) / 0.42)) : 0;
  const foe = mob && opponent(mob, sceneId);
  const height = foe ? foe.fit.h * foe.scale : 40;
  const radius = foe ? Math.max(12, Math.min(26, foe.fit.w * foe.scale * 0.52)) : 21;
  const fly = foe?.air ? 6 + Math.sin(seconds * 3.1) * 2 : 0;
  const enemy = { x: ENEMY.x - 26 * rush + (hit ? 2 : 0), y: ENEMY.y - fly - 3 * Math.sin(rush * Math.PI) };
  const center = { x: enemy.x - radius * 0.48, y: enemy.y - height * 0.51 + 16 };
  const dropped = fallen && opponent(fallen, sceneId);
  const levels = recent?.up || [];
  const gain = levels[0];
  const raised = gain ? actors.find(a => a.i === gain[0]) : undefined;
  const event = recent && (recent.sc && age < 2 ? 'Skillchain · ' + recent.sc
    : levels.length > 1 ? levels.length + ' squad mates leveled up!'
    : gain ? (mates[gain[0]]?.name || 'Level up') + '  Lv.' + gain[1] + ' ↑'
    : recent.close && age < 2 ? 'Close call!' : recent.link && age < 2 ? 'Link defeated!' : '');
  const changing = st.latest?.k === 'party' || st.latest?.k === 'move' || st.latest?.k === 'arrive';
  const notice = event || (changing && st.latest && sec - st.latest.t < 3 && !preview && phase !== 'home'
    ? st.latest.k === 'party' ? 'Joined a party' : camp?.title : '');
  const showLead = actors.find(a => a.dt > -0.53 && a.dt < 0.4);
  const activeName = showLead && (mates[showLead.i]?.name || party[showLead.i - mates.length]?.name);
  const showFire = teamPhase === 'rest';
  const onLayout = (e: LayoutChangeEvent) => setBox(e.nativeEvent.layout.width);

  return (
    <View style={[styles.wrap, pixelArt]} onLayout={onLayout} accessible
      accessibilityLabel={[label, mob?.name, event].filter(Boolean).join(', ') || 'Venture camp'}>
      {P > 0 && <>
        <Image source={scene.bg} resizeMode="stretch" fadeDuration={0} style={[StyleSheet.absoluteFill, pixelArt, styles.land]} />
        {tint ? <LinearGradient pointerEvents="none" colors={tint} style={StyleSheet.absoluteFill} /> : null}
        <LinearGradient colors={['rgba(2,9,34,0.19)', 'transparent', 'transparent', 'rgba(5,10,35,0.14)']}
          locations={[0, 0.32, 0.72, 1]} style={StyleSheet.absoluteFill} />
        <Air scene={sceneId} time={seconds} P={P} inside={indoors} night={tod === 'night'} />
        {dropped ? <>
          <Sheet {...dropped} P={P} frames={4} frame={age < 0.25 ? 3 : 0}
            x={ENEMY.x + 4 * smooth(age)} y={ENEMY.y + 7 * smooth(age) - (dropped.air ? 6 * (1 - smooth(age)) : 0)} o={1 - smooth(age / 1.05)} />
          {recent?.link && <Sheet {...dropped} P={P} frames={4} frame={3}
            x={218} y={99} o={0.75 * (1 - smooth(age / 1.05))} />}
        </> : null}
        {foe && !ending ? <>
          <Halo {...enemy} P={P} y={ENEMY.y} w={radius * 1.76} h={foe.air ? 4 : 6} color="#060b18" solid opacity={foe.air ? 0.24 : 0.42} />
          <Halo {...enemy} P={P} y={ENEMY.y} w={radius * 2} h={8} color={rush > 0.24 ? "#ff8974" : "#ffe3ae"} opacity={0.8} />
          <Sheet {...foe} frames={4} P={P} o={smooth((age - 1.85) / 0.38)}
            frame={hit ? 3 : rush > 0.52 ? 2 : Math.floor(seconds * 2.6) % 2} {...enemy} />
          {!still && <View style={[styles.marker, { left: (enemy.x - 4) * P, top: (enemy.y - height - 9 + Math.sin(seconds * 4)) * P,
            borderLeftWidth: 4 * P, borderRightWidth: 4 * P, borderTopWidth: 5 * P }]} />}
        </> : null}
        {actors.sort((a, b) => a.depth - b.depth).map(a => {
          const { m, i, slot, frame, pose, x, y, ground, action, color, dt } = a;
          const flipped = showFire && slot % 2 === 1;
          const width = m.kind === 'mate' && m.race >= 5 && m.race <= 6 ? 14 : 19;
          return <React.Fragment key={i}>
            <Halo P={P} x={x} y={ground} w={width} h={3.9} color="#110c1e" solid opacity={0.29} />
            {isCast(action) && dt >= -0.95 && dt <= -0.22 ?
              <Charge P={P} color={color} x={x} y={y} t={clamp((dt + 0.95) / 0.73)} /> : null}
            {phase === 'road' ? <Halo P={P} x={x - 8 - (seconds * 12 + i) % 6} y={y - 2}
              w={4} h={2} color="#ffe9be" solid opacity={0.36} /> : null}
            {flipped ? <View style={styles.facingLeft}>
              <Actor member={m} x={SCENE_W - x} y={y} P={P} frame={frame} pose={pose} />
            </View> : <Actor member={m} x={x} y={y} P={P} frame={frame} pose={pose} />}
          </React.Fragment>;
        })}
        {showFire && <Fire P={P} time={seconds} />}
        {actors.map(({ i, m, dt, action, color, x, y }) => dt >= -0.5 && dt < 0.8
          ? <Strike key={i} job={m.job} P={P} x={x} y={y} dt={dt} color={color} action={action}
              target={isSupport(action) ? front : center} /> : null)}
        {striking && counter >= 0 && counter < 0.42 ?
          <Halo P={P} x={front.x + 10} y={front.y - 15} w={6 + 13 * counter} h={18 + 24 * counter}
            color="#ecfaff" opacity={1 - counter / 0.42} /> : null}
        {recent && recent.sc && age < 1.5 && (!reduced || still) ?
          <Chain P={P} x={ENEMY.x} y={ENEMY.y - 24} name={recent.sc} age={age} /> : null}
        {recent?.close && age < 1 && !reduced ?
          <Strike P={P} {...front} dt={age * 0.8} action="heal" color="#9effc9" target={front} /> : null}
        {phase === 'home' || raised ? Array.from({ length: 8 }, (_, i) => {
          const f = ((raised ? age : seconds) * 0.42 + i / 8) % 1;
          const recipient = raised && levels.length > 1 ? actors.find(a => a.i === levels[i % levels.length][0]) : raised;
          const x = recipient ? recipient.x + (i * 13 % 32) - 16 : 20 + i * 28;
          return <Shimmer P={P} key={i} x={x} y={(recipient ? recipient.y : 93) - f * 42}
            size={6 + i % 3 * 2} color="#ffe38a" alpha={Math.sin(f * Math.PI)} />;
        }) : null}
        {!still && activeName && showLead && !notice && !recent && showLead.y > 85 ?
          <View style={[styles.attacker, { left: 4 * P, top: Math.max(48, 31 * P), maxWidth: 95 * P }]}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.tag, { color: '#071528',
              backgroundColor: jobColor[showLead.m.job] || '#fff3ce', fontSize: Math.max(10, P * 5.8) }]}>{showLead.m.job}</Text>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.tag, { flexShrink: 1, color: '#fff6db',
              fontSize: Math.max(10, P * 5.8) }]}>{activeName}</Text>
          </View> : null}
        {!still && recent?.x && age < 2.8 ? <Text style={[styles.float, { right: 6 * P, top: (64 - age * 3) * P,
          width: 88 * P, fontSize: Math.max(13, 9 * P), color: '#ffefac', opacity: 1 - smooth((age - 2.2) / 0.6) }]}
          maxFontSizeMultiplier={1.1}>+{recent.x} EXP</Text> : null}
        {!still && <CampHud P={P} now={now} label={label}
          enemy={ending ? undefined : mob?.name} level={st.fighting?.lv} range={preview && mob ? [mob.lo, mob.hi] : undefined} hp={st.hp} preview={preview} />}
        {!still && !!notice && <Toast text={notice} P={P} color={recent?.sc ? '#c3f5ff' : '#ffe8a4'} />}
      </>}
      <View pointerEvents="none" style={styles.rim} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', aspectRatio: STAGE_RATIO, overflow: 'hidden', backgroundColor: '#101828' },
  land: { width: '100%', height: '100%' },
  facingLeft: { ...StyleSheet.absoluteFill, transform: [{ scaleX: -1 }] },
  attacker: { position: 'absolute', flexDirection: 'row', backgroundColor: '#071528ee', borderRadius: 3, overflow: 'hidden' },
  tag: { fontFamily: F.bold, paddingHorizontal: 5, paddingVertical: 1 },
  rim: { ...StyleSheet.absoluteFill, borderColor: '#bba16f', borderWidth: 1 },
  marker: { position: 'absolute', width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderTopColor: '#ffe76c' },
  float: { position: 'absolute', textAlign: 'center', fontFamily: F.bold, textShadowColor: '#08142b',
    textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2.5 },
});
