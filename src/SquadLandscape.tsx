import React, { useState } from 'react';
import { Image, ImageStyle, Platform, StyleSheet, View } from 'react-native';
import { GEN_COLS, GEN_CX, GEN_FH, GEN_FOOT, GEN_FROWS, GEN_FW, GEN_SHEET } from './ventures/gen_art';

// Static cover art. The actual party is selected inside Ventures.
const party = [
  { sheet: GEN_SHEET.RDM[1], x: .20, y: .86, size: .86 },
  { sheet: GEN_SHEET.WAR[0], x: .45, y: .97, size: 1.07 },
  { sheet: GEN_SHEET.WHM[5], x: .73, y: .99, size: .87 },
];
const pixels = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as ImageStyle) : undefined;

export function SquadLandscape() {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const width = Math.min(area.width, area.height * 1.20);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={require('../assets/ventures/bg/latheine.png')} accessible={false}
        style={[st.bg, pixels]} fadeDuration={0} resizeMode="cover" />
      <View style={st.group} onLayout={({nativeEvent: {layout: {width, height}}}) =>
        setArea(prev => prev.width === width && prev.height === height ? prev : {width, height})}>
        {width > 0 && party.map(({sheet, x, y, size}, i) => {
          const w = Math.round(width * size), h = Math.round(w * GEN_FH / GEN_FW);
          const cx = (area.width - width) / 2 + width * x;
          const bottom = Math.round(area.height * (1-y));
          const feet = bottom + Math.round(h * (1 - GEN_FOOT / GEN_FH));
          return (
            <React.Fragment key={i}>
              <View style={[st.shade, {left: cx - w * .14, bottom: feet - 4, width: w * .3}]} />
              <View style={[st.frame, {left: Math.round(cx - w * GEN_CX / GEN_FW), bottom, width: w, height: h}]}>
                <Image source={sheet} accessible={false} fadeDuration={0} resizeMode="stretch"
                  style={[pixels, { width: w * GEN_COLS, height: h * GEN_FROWS }]} />
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bg: {width: '100%', height: '100%'},
  group: {position: 'absolute', top: 0, bottom: 0, right: 0, width: '51%', overflow: 'hidden'},
  frame: {position:'absolute', overflow:'hidden'},
  shade: {position:'absolute', height: 8, borderRadius: 30, backgroundColor:'rgba(4,15,26,0.43)'},
});
