import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { F, Icon, T, type IconName } from './ui';
import { TH } from './theme';

type KeyProps = {
  label: string;
  selected: boolean;
  motion: boolean;
  onPress: () => void;
};

function useKeyFeedback(motion: boolean) {
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!motion) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [motion, scale]);

  const press = (down: boolean) => {
    if (!motion) return;
    Animated.timing(scale, {
      toValue: down ? 0.96 : 1,
      duration: down ? 75 : 130,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    }).start();
  };

  return {
    scale, focused, hovered,
    handlers: {
      onPressIn: () => press(true),
      onPressOut: () => press(false),
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
      onHoverIn: () => setHovered(true),
      onHoverOut: () => setHovered(false),
    },
  };
}

export function CrystalTab({ id, label, icon, selected, wide, live, motion, onPress }: KeyProps & {
  id: 'home' | 'play' | 'market' | 'chat' | 'me'; icon: IconName; wide: boolean; live: boolean;
}) {
  const { scale, focused, hovered, handlers } = useKeyFeedback(motion);
  const tint = selected ? TH.barOn : focused || hovered ? '#FFFFFF' : TH.barIcon;

  return (
    <Pressable {...handlers} onPress={onPress} accessibilityRole="tab" accessibilityLabel={label}
      accessibilityState={{selected}} aria-selected={selected}
      style={({pressed}) => [
        styles.tab, wide && styles.rail, (hovered || pressed) && styles.hovered,
        selected && styles.tabOn, !wide && TH.name==='dark' && styles.darkTab, focused && styles.focused,
      ]}>
      {selected && <View pointerEvents="none" style={[styles.indicator, !wide && TH.name==='dark' && styles.goldRule, wide && styles.railIndicator]}>
        {!wide && TH.name==='dark' && <View style={styles.diamond}/>}
      </View>}
      <Animated.View pointerEvents="none" style={[styles.tabBody, wide && styles.railBody, {transform:[{scale}]}]}>
        <View style={styles.icon}>
          <Icon name={icon} size={TH.name==='dark'?22:20} color={tint} />
          {id === 'chat' && live && <View style={styles.live} />}
        </View>
        <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}
          style={[styles.tabLabel, wide && styles.railLabel, {color:tint}, selected && styles.lit]}>{label}</T>
      </Animated.View>
    </Pressable>
  );
}

function Segment({ label, selected, motion, onPress, weight }: KeyProps & { weight: number }) {
  const { scale, focused, hovered, handlers } = useKeyFeedback(motion);
  const tint = TH.name==='dark' ? (selected ? TH.accent : TH.dim) : selected ? TH.segOnText : TH.titleText;

  return (
    <Pressable {...handlers} onPress={onPress} accessibilityRole="tab" accessibilityLabel={label}
      accessibilityState={{selected}} aria-selected={selected}
      style={({pressed}) => [
        styles.segment, {flex:weight}, (hovered || pressed) && styles.hovered,
        selected && styles.segmentOn, focused && styles.focused, selected && focused && TH.name!=='dark' && styles.focusedOn,
      ]}>
      <Animated.View pointerEvents="none" style={{transform:[{scale}]}}>
        <T numberOfLines={2} style={[styles.segmentLabel, {color:tint}, selected && styles.lit]}>{label}</T>
      </Animated.View>
    </Pressable>
  );
}

export function CrystalSeg<K extends string>({ items, value, onChange, motion, style }: {
  items: readonly {id: K; label: string}[]; value: K; onChange: (id: K) => void;
  motion: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityRole="tablist" style={[styles.strip, style]}>
      {items.map(item => <Segment key={item.id} label={item.label} selected={item.id === value}
        weight={items.length === 2 ? Math.max(10, item.label.length) : 1}
        motion={motion} onPress={() => onChange(item.id)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: {
    flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 55,
    justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: 8,
  },
  tabBody: {alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 5, paddingHorizontal: 2},
  tabOn: {backgroundColor: TH.barOnBg, borderColor: TH.rowLine},
  darkTab: {minHeight:60, borderRadius:0, borderColor:'transparent'},
  goldRule: {width:'80%', alignItems:'center', justifyContent:'center'},
  diamond: {width:7, height:7, backgroundColor:TH.barOn, transform:[{rotate:'45deg'}]},
  hovered: {backgroundColor: TH.name === 'aero' ? TH.barOnBg : TH.rowPressed},
  focused: {borderColor: '#BDEFFF'},
  focusedOn: {borderColor: TH.segOnText},
  icon: {width: 26, height: 24, alignItems: 'center', justifyContent: 'center'},
  indicator: {position: 'absolute', top: -1, width: 20, height: 2, alignSelf: 'center', borderRadius: 2, backgroundColor: TH.barOn},
  live: {
    position: 'absolute', top: 0, right: 0, width: 8, height: 8, borderRadius: 4,
    borderWidth: 1, borderColor: TH.taskEdge, backgroundColor: TH.dotOn,
  },
  tabLabel: {fontFamily: F.semi, fontSize: 12, textAlign: 'center', maxWidth: '100%'},
  lit: {fontFamily: F.bold},
  rail: {flexGrow: 0, flexShrink: 0, flexBasis: 'auto', minHeight: 48},
  railBody: {flexDirection: 'row', justifyContent: 'flex-start', gap: 10, paddingHorizontal: 12},
  railIndicator: {left: -1, top: '25%', width: 2, height: '50%', alignSelf: 'auto'},
  railLabel: {fontSize: 15, flexShrink: 1},
  strip: {
    flexDirection: 'row', alignItems: 'stretch', gap: 2, borderWidth: 1,
    borderColor: TH.rowLine, backgroundColor: TH.name === 'aero' ? TH.taskEdge : TH.barBg, padding: 2, borderRadius: 10,
  },
  segment: {
    minHeight: 44, minWidth: 0, justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 3,
    borderRadius: 7, borderWidth: 1, borderColor: 'transparent',
  },
  segmentOn: TH.name==='dark' ? {backgroundColor:'#253B50', borderBottomColor:TH.accent, borderBottomWidth:2} : {backgroundColor: TH.segOn},
  segmentLabel: {fontSize: 14, fontFamily: F.semi, textAlign: 'center'},
});
