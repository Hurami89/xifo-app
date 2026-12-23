// The display follows FishScreen's automatic casts. The reel and arrows only report what the line is doing.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Btn, F, T } from '../ui';
import { useSceneryMotion } from '../scenery';
import Scene, { FISH_PIXELS, SCENE_RATIO } from './Scene';
import { PX_BOBBER, PX_REEL, PX_RIPPLE2, PX_STAR } from './sprites';
import { Swimmer } from './swimmers';

type SceneProps = Omit<React.ComponentProps<typeof Scene>, 'hideTag'>;
export type FishingStationProps = SceneProps & {
  zoneName: string; spotName: string; auto: boolean; status: string; casts: number; caught: number;
  limitText?: string; disabled?: boolean; onToggle: () => void;
};
const driver = { useNativeDriver: Platform.OS !== 'web', isInteraction: false };
const notches = Array.from({length:9}, (_, n) => n + 1);
const gold = '#FFDB98', sea = '#95EFDF', coral = '#FFAE92';

function Stamina({ value, motion }: { value: number; motion: boolean }) {
  const pct = Math.min(100, Math.max(0, value));
  const trail = useRef(new Animated.Value(pct / 100)).current;
  useEffect(() => {
    if (!motion) { trail.setValue(pct / 100); return; }
    const a = Animated.timing(trail, { ...driver, toValue: pct / 100, duration: 340, easing: Easing.out(Easing.quad) });
    a.start();
    return () => a.stop();
  }, [trail, motion, pct]);
  return (
    <View style={st.track} accessibilityRole="progressbar" accessibilityLabel="Catch stamina"
      {...(Platform.OS === 'web'
        ? { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(pct) }
        : { accessibilityValue: { min: 0, max: 100, now: Math.round(pct) } })}>
      {motion && <Animated.View style={[st.afterglow, { transform: [{scaleX:trail}] }]} />}
      <LinearGradient colors={pct <= 25 ? ['#FFEAB6', '#F5A656', '#B85739'] : ['#ADFBE9', '#3CD2BF', '#168098']}
        style={{height:'100%', width:`${pct}%`}} />
      {notches.map(n => <View key={n} style={[st.notch, { left:`${n * 10}%` }]} />)}
    </View>
  );
}

type Pull = 'hit' | 'miss' | null;
function usePull(fighting: boolean, hit: number, miss: number) {
  const prev = useRef({hit, miss});
  const [pull, set] = useState<Pull>(null);
  useEffect(() => {
    const last = prev.current;
    prev.current = {hit, miss};
    if (!fighting) { set(null); return; }
    if (hit === last.hit && miss === last.miss) return;
    set(miss !== last.miss ? 'miss' : 'hit');
    const reset = setTimeout(() => set(null), 480);
    return () => clearTimeout(reset);
  }, [fighting, hit, miss]);
  return fighting ? pull : null;
}

function LineIcon({ phase, fishId, critical, arrow, pull, motion }: Pick<SceneProps,'phase'|'fishId'|'critical'|'arrow'> & {
  pull: Pull; motion: boolean;
}) {
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!motion) { beat.setValue(1); return; }
    beat.setValue(0);
    const sway = phase === 'wait';
    const stroke = Animated.timing(beat, { ...driver, toValue: 1, duration: sway ? 2050 : phase === 'cast' ? 690 : 360,
      easing: sway ? Easing.linear : Easing.out(Easing.quad) });
    const a = sway ? Animated.loop(stroke) : stroke;
    a.start();
    return () => a.stop();
  }, [beat, phase, pull, arrow, motion]);

  const prize = phase === 'caught' && fishId != null;
  const reeling = phase === 'fight';
  const floating = phase === 'wait' || phase === 'idle';
  const path = phase === 'cast' ? [2,-6,0] : phase === 'wait' ? [0,3,0] : phase === 'bite' ? [0,6,1] : [0,0,0];
  const dy = beat.interpolate({inputRange:[0,.5,1],outputRange:path});
  const turn = beat.interpolate({inputRange:[0,1],outputRange:[pull === 'miss' ? '90deg' : '-180deg','0deg']});
  const scale = beat.interpolate({inputRange:[0,.6,1],outputRange:[.7,1.13,1]});
  return (
    <View accessible={false} pointerEvents="none" style={[st.icon, prize && st.prize, pull === 'miss' && st.slip]}>
      {prize ? (
        <Animated.View style={[{width:42,height:22},motion && {transform:[{scale}]}]}>
          <Swimmer fishId={fishId} x={21} y={11} w={42} h={21} flip={false} P={1} cycle={0} />
        </Animated.View>
      ) : reeling ? <>
        <Animated.Image accessible={false} source={PX_REEL.img} fadeDuration={0}
          style={[st.reel,motion && (pull || arrow) && {transform:[{rotate:turn}]}]} />
        {arrow && <View style={[st.chevron,arrow === 'L' ? {left:4,transform:[{rotate:'-135deg'}]} : {right:4,transform:[{rotate:'45deg'}]}]} />}
      </> : <>
        {floating && <Image accessible={false} style={st.ripples} source={PX_RIPPLE2.img} fadeDuration={0} />}
        <Animated.Image accessible={false} source={PX_BOBBER.img} fadeDuration={0}
          style={[st.float, motion && {transform:[{translateY:dy}]},phase === 'lost' && {opacity:.5,transform:[{rotate:'65deg'}]}]} />
        {phase === 'bite' && critical && <Image accessible={false} source={PX_STAR.img} style={st.star} fadeDuration={0} />}
      </>}
    </View>
  );
}

export function FishingStation({ zoneName, spotName, auto, onToggle, disabled, casts, caught, status, limitText,
  ...scene }: FishingStationProps) {
  const { phase, arrow, active = true, hitTick, missTick = 0, fishId, catchName, catchSize, critical, stamina = 100 } = scene;
  const { visible, motion } = useSceneryMotion(active);
  const fight = phase === 'fight';
  const pull = usePull(visible && fight, hitTick, missTick);
  const prize = phase === 'caught' && catchName;
  const report = prize ? catchName
    : fight ? arrow ? (arrow === 'L' ? 'Pulling left' : 'Pulling right') : pull === 'miss' ? 'Missed pull' : 'Reeling in'
    : phase === 'bite' && critical ? 'Hooked fast!'
    : phase === 'idle' && auto ? 'Next cast soon' : status;
  const tint = prize || phase === 'bite' ? gold : phase === 'lost' || pull === 'miss' ? coral : auto ? sea : '#E4EDF6';
  return (
    <>
      <View style={st.water}><Scene {...scene} hideTag /></View>
      <LinearGradient colors={['#6C5B3F','#F0CF85','#6C5B3F']} start={{x:0,y:0}} end={{x:1,y:0}} style={st.trim} />
      <LinearGradient colors={['#16364C','#0E253A','#09192A']} style={st.panel}>
        <View style={st.actions}>
          <View style={st.location}>
            <T accessibilityRole="header" style={st.title}>{zoneName}</T>
            <T style={st.sub}>{spotName}</T>
          </View>
          <Btn primary={!auto} label={auto ? 'Stop' : 'Start fishing'} disabled={disabled} onPress={onToggle} wrap
            style={{minWidth: auto ? 88 : 124, maxWidth:'100%'}} />
        </View>
        <View style={st.readout}>
          <LineIcon phase={phase} arrow={arrow} critical={critical} fishId={fishId} pull={pull} motion={motion} />
          <View style={st.summary}>
            <View style={st.line}>
              <T style={[st.report,{color:tint}]} accessibilityLiveRegion={fight ? 'none' : 'polite'}>{report}</T>
              {fight ? <T style={st.value}>Stamina {Math.round(Math.min(100, Math.max(0, stamina)))}%</T>
                : prize && !!catchSize ? <T style={[st.value,{color:gold}]}>{catchSize} ilms</T> : null}
            </View>
            {fight && <Stamina value={stamina} motion={motion} />}
            <T style={st.sub}>{auto ? 'Auto  ·  ' + casts + (casts === 1 ? ' cast' : ' casts') + '  ·  ' + caught + ' caught' : 'Automatic fishing'}
              {limitText ? '  ·  ' + limitText : ''}</T>
          </View>
        </View>
      </LinearGradient>
    </>
  );
}

export default FishingStation;

const st = StyleSheet.create({
  water: { width:'100%', aspectRatio:SCENE_RATIO, overflow:'hidden', backgroundColor:'#0A1A2C' },
  trim: { height:2 },
  panel: { paddingHorizontal:10, paddingVertical:8, gap:7, borderBottomWidth:1, borderBottomColor:'#30475D' },
  actions: { flexDirection:'row', flexWrap:'wrap', gap:7, alignItems:'center' },
  location: { flexGrow:1, flexShrink:1, flexBasis:120, minWidth:0, gap:1 },
  title: { fontFamily:'Cinzel', fontSize:16, color:'#FFE4B5' },
  sub: { fontSize:12.5, lineHeight:16, color:'#B4CCDB' },
  readout: { minHeight:56, paddingTop:6, borderTopWidth:1, borderTopColor:'#2E4A5E', flexDirection:'row', alignItems:'center', gap:9 },
  icon: { width:50, height:36, backgroundColor:'#08182A', borderColor:'#305A73', borderWidth:1, borderRadius:5, alignItems:'center', justifyContent:'center' },
  prize: { borderColor:'#A88D55', backgroundColor:'#26283A' },
  slip: { borderColor:'#B06550' },
  float: { ...FISH_PIXELS,width:10,height:16 },
  ripples: { ...FISH_PIXELS,width:36,height:12,position:'absolute',bottom:3 },
  star: { ...FISH_PIXELS,position:'absolute',width:10,height:10,right:6,top:4 },
  reel: { ...FISH_PIXELS,width:24,height:24 },
  chevron: { position:'absolute',width:7,height:7,borderTopWidth:2,borderRightWidth:2,borderColor:gold },
  summary: { flex:1,minWidth:0,gap:2 },
  line: { flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',columnGap:6 },
  report: { flexShrink:1, fontFamily:'Pixel-Bold', fontSize:16, lineHeight:19 },
  value: { fontFamily:F.semi, fontSize:12, color:'#C8E7F0', fontVariant:['tabular-nums'] },
  track: { height:8, borderRadius:2, borderWidth:1, borderColor:'#3A5871', backgroundColor:'#050F21', overflow:'hidden' },
  afterglow: { ...StyleSheet.absoluteFill, transformOrigin:'left center', backgroundColor:'#FFDF9F' },
  notch: { position:'absolute', top:0, bottom:0, width:1, backgroundColor:'#06111C90' },
});
