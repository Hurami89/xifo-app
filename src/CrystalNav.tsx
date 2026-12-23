import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { F, Icon, T, type IconName } from './ui';
import { TH } from './theme';

const palettes = {
  dark:     { deep:'#0A192D', rim:'#395573', sheen:'#244363', face:['#365D7D','#1C3C5B','#10273F'], ink:'#C2D6E8', gold:'#FFE09C', edge:'#C7A161' },
  vanadiel: { deep:'#11183F', rim:'#5867A0', sheen:'#324582', face:['#525D9D','#323F7C','#192855'], ink:'#D1D9F6', gold:'#FFEBB3', edge:'#C9A667' },
  online:   { deep:'#0F1422', rim:'#3C4961', sheen:'#2B354E', face:['#4B5060','#2A364C','#182133'], ink:'#C2CEE3', gold:'#FFDC66', edge:'#D0A446' },
  aero:     { deep:'#103E86', rim:'#6AAFF4', sheen:'#246BC0', face:['#277ECD','#1255A6','#123777'], ink:'#E6F4FF', gold:'#FFF0B9', edge:'#FCDA80' },
} as const;
const driver = { useNativeDriver: Platform.OS !== 'web', isInteraction: false };

type KeyProps = {
  label: string;
  selected: boolean;
  motion: boolean;
  onPress: () => void;
};

// One shot per selection. Only transforms and opacity change on the native driver.
function useKeyMotion(selected: boolean, motion: boolean) {
  const shine = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!motion || !selected) { shine.setValue(1); return; }
    shine.setValue(0);
    const flash = Animated.timing(shine, {
      ...driver, toValue: 1, duration: 490, easing: Easing.out(Easing.quad),
    });
    flash.start();
    return () => flash.stop();
  }, [motion, selected, shine]);
  useEffect(() => {
    if (!motion) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [motion, scale]);
  const touch = (down: boolean) => {
    if (!motion) return;
    const action = down
      ? Animated.timing(scale, { ...driver, toValue:.94, duration:75, easing:Easing.out(Easing.quad) })
      : Animated.spring(scale, { ...driver, toValue:1, stiffness:390, damping:23, mass:.72 });
    action.start();
  };
  return {
    shine, scale, focused, hovered,
    handlers: {
      onPressIn: () => touch(true), onPressOut: () => touch(false),
      onFocus: () => setFocused(true), onBlur: () => setFocused(false),
      onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false),
    },
  };
}

function Glint({ shine }: { shine: Animated.Value }) {
  const [width, setWidth] = useState(0);
  const opacity = shine.interpolate({inputRange:[0,.18,.72,1],outputRange:[0,1,.76,0]});
  const x = shine.interpolate({inputRange:[0,1],outputRange:[-58,width+18]});
  return (
    <View pointerEvents="none" style={styles.clip} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.ray, {opacity, transform:[{translateX:x},{skewX:'-22deg'}]}]}>
        <LinearGradient colors={['rgba(255,242,195,0)','rgba(255,242,195,.23)','rgba(255,252,233,0)']}
          start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

export function CrystalTab({ id, label, icon, selected, wide, live, motion, onPress }: KeyProps & {
  id:'home'|'play'|'market'|'chat'|'me'; icon: IconName; wide: boolean; live: boolean;
}) {
  const p = palettes[TH.name];
  const {shine, scale, focused, hovered, handlers} = useKeyMotion(selected, motion);
  const tint = selected ? p.gold : hovered || focused ? '#FFFFFF' : p.ink;
  const lift = shine.interpolate({ inputRange:[0,.32,.72,1], outputRange:[0,-2.5,.5,0] });
  return (
    <Pressable {...handlers} onPress={onPress} accessibilityRole="tab" accessibilityLabel={label}
      accessibilityState={{selected}} aria-selected={selected} style={[styles.tab, wide && styles.rail]}>
      {({pressed}) => <>
        <LinearGradient pointerEvents="none" colors={selected ? p.face : [p.sheen,p.deep]}
          style={[styles.tabFill, wide && styles.railFill, { opacity:selected || hovered || pressed ? 1 : .48,
            borderColor:focused ? '#99EEFF' : selected ? p.edge : hovered ? p.rim : 'transparent' }]} />
        {selected && <Glint shine={shine} />}
        <Animated.View pointerEvents="none" style={[styles.tabBody, wide && styles.railBody,
          {transform:[{scale}], opacity: pressed && !motion ? .72 : 1}]}>
          <Animated.View style={[styles.crest, {transform:[{translateY:lift}]}]}>
            <LinearGradient colors={selected ? [p.edge,p.gold,'#996A32'] : [p.rim,p.deep]}
              start={{x:0,y:0}} end={{x:1,y:1}} style={styles.cut}>
              <LinearGradient colors={selected ? [p.sheen,p.deep] : [p.deep,p.sheen]} style={styles.socket} />
            </LinearGradient>
            <Icon name={icon} size={22} color={tint} />
            {selected && !wide && <>
              <View style={[styles.spark, {left:1, backgroundColor:p.gold}]} />
              <View style={[styles.spark, {right:1, backgroundColor:p.gold}]} />
            </>}
            {id === 'chat' && live && <View style={[styles.live,{backgroundColor:TH.dotOn}]} />}
          </Animated.View>
          <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.82}
            style={[styles.tabLabel,wide && styles.railLabel, {color:tint}, selected && styles.lit]}>{label}</T>
        </Animated.View>
      </>}
    </Pressable>
  );
}

function Segment({ label, selected, motion, onPress, weight }: KeyProps & {weight:number}) {
  const p = palettes[TH.name];
  const {shine, scale, focused, hovered, handlers} = useKeyMotion(selected, motion);
  return (
    <Pressable {...handlers} onPress={onPress} accessibilityRole="tab" accessibilityLabel={label}
      accessibilityState={{selected}} aria-selected={selected} style={[styles.segment,{flex:weight}]}>
      {({pressed}) => (
        <Animated.View pointerEvents="none" style={[styles.keycap, {transform:[{scale}],
          opacity: pressed && !motion ? .72 : 1,
          borderColor:focused ? '#99EEFF' : selected ? p.edge : hovered ? p.ink : p.rim}]}>
          <LinearGradient colors={selected ? p.face : [p.sheen,p.deep]} style={StyleSheet.absoluteFill} />
          <View style={styles.bevel} />
          {selected && <Glint shine={shine} />}
          <T numberOfLines={2} style={[styles.segmentLabel, {color: selected ? p.gold : hovered || focused ? '#FFFFFF' : p.ink},
            selected && styles.lit]}>{label}</T>
          {selected && <View style={styles.underline}>
            <LinearGradient start={{x:0,y:0}} end={{x:1,y:0}} colors={['transparent',p.gold,'transparent']}
              style={styles.rule} />
            <View style={[styles.gem, {backgroundColor:p.gold,borderColor:p.deep}]} />
          </View>}
        </Animated.View>
      )}
    </Pressable>
  );
}

export function CrystalSeg<K extends string>({ items, value, onChange, motion, style }: {
  items: readonly {id:K; label:string}[]; value:K; onChange:(id:K)=>void; motion:boolean; style?:StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityRole="tablist" style={[styles.strip,style]}>
      {items.map(item => <Segment key={item.id} label={item.label} selected={item.id === value}
        weight={items.length === 2 ? Math.max(10,item.label.length) : 1}
        motion={motion} onPress={() => onChange(item.id)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  clip:{...StyleSheet.absoluteFill, borderRadius:6, overflow:'hidden'},
  ray:{position:'absolute', left:0, width:44, top:0, bottom:0},
  tab:{flexGrow:1, flexShrink:1, flexBasis:0, minWidth:0, minHeight:67, justifyContent:'center', marginHorizontal:1, marginVertical:3, borderRadius:7, overflow:'hidden'},
  tabFill:{...StyleSheet.absoluteFill, borderRadius:7, borderWidth:1},
  tabBody:{alignItems:'center', justifyContent:'center', gap:1, paddingVertical:5},
  crest:{width:56, height:39, alignItems:'center', justifyContent:'center'},
  cut:{position:'absolute', width:29, height:29, borderRadius:5, transform:[{rotate:'45deg'}], padding:1.3},
  socket:{flex:1, borderRadius:4},
  spark:{position:'absolute', width:4, height:4, transform:[{rotate:'45deg'}]},
  live:{position:'absolute', top:2, right:7, width:10, height:10, borderRadius:5, borderWidth:1.5, borderColor:'#091A33'},
  tabLabel:{fontFamily:F.semi, fontSize:12, letterSpacing:.15, textAlign:'center', maxWidth:'100%'},
  lit:{fontFamily:F.bold, textShadowColor:'rgba(248,181,73,.42)', textShadowRadius:6, textShadowOffset:{width:0,height:0}},
  rail:{flexGrow:0, flexShrink:0, flexBasis:'auto', minHeight:55, marginVertical:0},
  railFill:{borderRadius:6},
  railBody:{flexDirection:'row', justifyContent:'flex-start', gap:7, paddingLeft:2},
  railLabel:{fontSize:16, flexShrink:1},
  strip:{flexDirection:'row', alignItems:'stretch', gap:4},
  segment:{minHeight:44, paddingVertical:3},
  keycap:{flexGrow:1, alignItems:'center', justifyContent:'center', minHeight:38, paddingHorizontal:3, paddingVertical:5,
    borderRadius:6, borderWidth:1, overflow:'hidden'},
  bevel:{position:'absolute', top:0, left:3, right:3, height:1, backgroundColor:'rgba(217,237,255,.24)'},
  segmentLabel:{fontSize:14, fontFamily:F.semi, letterSpacing:.2, textAlign:'center'},
  underline:{position:'absolute', left:'12%', right:'12%', bottom:0, height:8, alignItems:'center', justifyContent:'center'},
  rule:{position:'absolute', width:'100%', height:1},
  gem:{width:7, height:7, borderWidth:1, transform:[{rotate:'45deg'}]},
});
