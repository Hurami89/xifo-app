import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const plateau = require('../assets/art/home_plateau.webp');

function Crystal({ size }: { size: number }) {
  return (
    <View style={{ transform: [{ scaleY: 1.65 }] }}>
      <LinearGradient colors={['#f7ffff', '#77e7ff', '#347cb8', '#29386b']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[st.gem, { width: size, height: size }]} />
    </View>
  );
}

// Keep the full width of the website painting, including the party on the far right.
// Size the wordmark to its own frame so it also fits the resizable desktop layout.
export default function HomeBanner({ wide }: { wide: boolean }) {
  const [h, setHeight] = useState(140);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="XI Forever Offline. Adventurers overlooking La Theine Plateau."
      onLayout={e => {
        const { height } = e.nativeEvent.layout;
        if (height > 0) setHeight(height);
      }}
      style={[st.frame, wide && st.wide]}>
      <Image accessible={false} source={plateau} style={st.painting} resizeMode="cover" fadeDuration={0} />
      <LinearGradient colors={['#031125D9', '#061529AD', '#081A3300']} locations={[0, 0.22, 0.57]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={st.mark}>
        <View style={[st.line, { gap: h * 0.055 }]}>
          <View style={st.rule} />
          <Crystal size={h * 0.061} />
          <Text allowFontScaling={false} style={[st.type, { fontSize: h * 0.4, lineHeight: h * 0.45 }]}>XI</Text>
          <Crystal size={h * 0.061} />
          <View style={st.rule} />
        </View>
        <Text allowFontScaling={false} style={[st.type, { fontSize: h * 0.149, lineHeight: h * 0.19, letterSpacing: h * 0.009 }]}>FOREVER</Text>
        <Text allowFontScaling={false} style={[st.type, {
          color: '#ffd58b', fontSize: h * 0.104, lineHeight: h * 0.15, letterSpacing: h * 0.046, paddingLeft: h * 0.046,
        }]}>OFFLINE</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 2027 / 776, justifyContent: 'center', backgroundColor: '#06152c', overflow: 'hidden' },
  wide: { aspectRatio: 3.2, maxHeight: 273 },
  painting: { position: 'absolute', width: '100%', height: '100%' },
  mark: { position: 'absolute', width: '42%', alignItems: 'center' },
  line: { width: '88%', flexDirection: 'row', alignItems: 'center' },
  rule: { flex: 1, height: 1, backgroundColor: '#e6ba72' },
  gem: { borderColor: '#fff0c2', borderWidth: 1, transform: [{ rotate: '45deg' }] },
  type: {
    fontFamily: 'Cinzel', includeFontPadding: false, color: '#fff0c6',
    textShadowColor: '#020713', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 5,
  },
});
