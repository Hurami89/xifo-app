import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { DAY_COLORS, DAYS, vanaNow } from '../fishing/vanatime';
import { F } from '../ui';

const pad = (v: number) => String(v).padStart(2, '0');
const glass = ['#193653f5', '#0e223bf2', '#071325ee'] as const;

type Props = { P: number; label?: string; enemy?: string; level?: number; range?: [number, number]; hp: number; now: number; preview?: boolean };
export const CampHud = React.memo(function CampHud({ P, label, enemy, level, range, hp, now, preview }: Props) {
  const { day, hour, minute } = vanaNow(now);
  const fontSize = Math.max(11, 6.8 * P);
  const tiny = Math.max(10, 5.8 * P);
  const offset = 4 * P;
  const targetLevel = level ? String(level) : range ? (range[0] === range[1] ? String(range[0]) : range.join('–')) : '';
  const progress = Math.max(0, Math.min(100, Math.round((1 - hp) * 100)));
  return <View style={[styles.top, { top: offset, left: offset, right: offset }]}>
    <LinearGradient colors={glass} style={[styles.window, { maxWidth: enemy ? '44%' : '85%' }]}>
      <View style={styles.inset}>
        <View style={styles.row}>
          <View style={[styles.gem, { backgroundColor: DAY_COLORS[day] }]} />
          <Text style={[styles.bold, { color: '#fff1ba', fontSize: tiny }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {DAYS[day]}  {pad(hour)}:{pad(minute)}
          </Text>
        </View>
        {label ? <Text style={[styles.line, { fontSize }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{label}</Text> : null}
      </View>
    </LinearGradient>
    {enemy ? <LinearGradient colors={glass} style={[styles.window, styles.target]}>
      <View style={styles.inset}>
        <View style={styles.row}>
          <Text style={[styles.bold, { fontSize, flex: 1 }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{enemy}</Text>
          {!preview && targetLevel ? <Text style={[styles.line, { fontSize: tiny, color: '#ffecae' }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>Lv.{targetLevel}</Text> : null}
        </View>
        {preview ? <Text style={[styles.line, { fontSize: tiny, color: '#c2e3ff' }]}>Preview{targetLevel ? '   ·   Lv.' + targetLevel : ''}</Text> :
          <View accessibilityLabel="Fight progress" style={[styles.track, { height: Math.max(5, P * 3.2) }]}>
            <LinearGradient colors={['#fff0d4', '#ff9476', '#e34d48', '#9f2228']} style={{ height: '100%', width: (progress + '%') as `${number}%` }} />
          </View>}
      </View>
    </LinearGradient> : null}
  </View>;
});

export function Toast({ text, P, color }: { text: string; P: number; color: string }) {
  return <View style={[styles.message, { top: Math.max(43, 32 * P) }]}>
    <LinearGradient colors={['transparent', '#081337e8', '#081337ee', '#081337e8', 'transparent']} start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }} style={{ paddingHorizontal: 15 * P, paddingVertical: 2 * P }}>
      <Text style={[styles.bold, { color, fontSize: Math.max(12, 8 * P), textAlign: 'center' }]} numberOfLines={1}
        maxFontSizeMultiplier={1.1}>{text}</Text>
    </LinearGradient>
  </View>;
}

const styles = StyleSheet.create({
  top: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  window: { borderColor: '#d9bc81', borderWidth: 1, borderRadius: 3, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  inset: { borderColor: '#52718e', borderWidth: 1, borderRadius: 2, paddingHorizontal: 6, paddingVertical: 3 },
  gem: { height: 6, width: 6, transform: [{ rotate: '45deg' }], borderColor: '#ffffffd0', borderWidth: 0.6, marginRight: 1 },
  target: { width: '53%', borderColor: '#ed9d7d' },
  line: { fontFamily: F.reg, color: '#edf6ff', flexShrink: 1 },
  bold: { fontFamily: F.bold, color: '#fff', flexShrink: 1, textShadowColor: '#050916', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 1 },
  track: { backgroundColor: '#080c20', borderWidth: 1, borderColor: '#b69565', marginTop: 4, borderRadius: 2, overflow: 'hidden' },
  message: { position: 'absolute', width: '100%', alignItems: 'center' },
});
