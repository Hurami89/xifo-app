import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Camp, Ev, VMate } from './api';
import { SCENES } from './art';
import { F, T } from '../ui';
import { JOBS } from '../armory';
import Stage, { EnemyPortrait, MatePortrait, pixelArt } from './Stage';
import { jobColor, jobNames } from './visuals';

export function CampTile({ camp, selected }: { camp: Camp; selected: boolean }) {
  const art = SCENES[camp.scene] || SCENES.ronfaure;
  return <View style={[s.tile, selected && s.active]}>
    <Image source={art.bg} resizeMode="cover" style={[StyleSheet.absoluteFill, pixelArt, s.fill]} />
    <LinearGradient colors={['transparent', '#09132594']} style={StyleSheet.absoluteFill} />
    {camp.mobs[0] ? <EnemyPortrait mob={camp.mobs[0]} scene={camp.scene} size={46} /> : null}
  </View>;
}

// The rehearsal is local. Selecting a target never changes what the hub will send.
export function CampPreview({ camp, camps, mates, active }: {
  camp: Camp; camps: Record<string, Camp>; mates: VMate[]; active: boolean;
}) {
  const [target, setTarget] = useState(0);
  const chosen = camp.mobs[target] ? target : 0;
  const events = useMemo<Ev[]>(() => [{ t: 0, k: 'arrive', camp: camp.id },
    { t: 90, k: 'kill', c: camp.id, m: chosen }], [camp.id, chosen]);
  return <View style={s.preview}>
    <Stage preview active={active} camps={camps} events={events} sec={10} over={false}
      mates={mates} party={[]} label={camp.title} />
    {camp.mobs.length > 1 && <View style={s.samples}>
      <T style={s.caption}>Preview an enemy</T>
      <View style={s.grid}>
        {camp.mobs.map((mob, i) => {
          const on = i === chosen;
          return <Pressable key={i} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={mob.name + ', level ' + mob.lo + ' to ' + mob.hi} onPress={() => setTarget(i)}
            style={[s.choice, camp.mobs.length === 6 && s.six, on && s.chosen]}>
            <EnemyPortrait scene={camp.scene} mob={mob} size={37} />
            <View style={s.grow}>
              <T style={[s.foe, on && s.highlight]} numberOfLines={2}>{mob.name}</T>
              <T style={s.level}>Lv. {mob.lo}{mob.hi !== mob.lo ? '–' + mob.hi : ''}</T>
            </View>
          </Pressable>;
        })}
      </View>
    </View>}
  </View>;
}

export function JobPlate({ mate, sub }: { mate: VMate; sub: number }) {
  const code = JOBS[mate.job - 1] || '?';
  const tone = jobColor[code] || '#efd499';
  const support = JOBS[sub - 1];
  return <LinearGradient colors={['#142a45', '#091526']} start={{x:0,y:0}} end={{x:1,y:0}}
    style={[s.plate, { borderLeftColor: tone }]}>
    <LinearGradient colors={[tone + '38', '#0a1426']} style={s.portrait}><MatePortrait mate={mate} size={79} /></LinearGradient>
    <View style={s.grow}>
      <T style={[s.caption, { color: tone }]}>{code}  ·  Lv. {mate.level}</T>
      <T style={s.jobName}>{jobNames[code] || code}</T>
      <T style={s.support}>{support ? 'Support · ' + (jobNames[support] || support) : 'No support job'}</T>
    </View>
  </LinearGradient>;
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  tile: { width: 76, height: 54, alignItems: 'center', justifyContent: 'flex-end', borderWidth: 1, borderColor: '#687e92', borderRadius: 4, overflow: 'hidden' },
  active: { borderColor: '#f6ce77' },
  preview: { marginBottom: 10, backgroundColor: '#0b192d', borderRadius: 5, overflow: 'hidden' },
  samples: { paddingHorizontal: 9, paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  caption: { color: '#f3d495', fontFamily: F.bold, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase' },
  choice: { flexDirection: 'row', gap: 5, alignItems: 'center', flexBasis: 141, flexGrow: 1, borderRadius: 4,
    backgroundColor: '#11263d', borderWidth: 1, borderColor: '#334760', padding: 5, minHeight: 50 },
  six: { flexBasis: '31%', minWidth: 134 },
  chosen: { borderColor: '#f3cc84', backgroundColor: '#293d51' },
  foe: { fontFamily: F.semi, color: '#ecf3f9', fontSize: 12, lineHeight: 15 },
  highlight: { color: '#ffe1a8' },
  level: { fontSize: 11, color: '#b2c9df', marginTop: 2 },
  plate: { flexDirection: 'row', gap: 14, padding: 8, marginBottom: 12, borderWidth: 1, borderLeftWidth: 3,
    borderColor: '#55667f', alignItems: 'center', borderRadius: 5, overflow: 'hidden' },
  portrait: { width: 81, height: 81, borderRadius: 4, overflow: 'hidden' },
  jobName: { color: '#fff6df', fontFamily: F.bold, fontSize: 21, marginVertical: 2 },
  support: { color: '#c9d9ed', fontSize: 13 },
});
