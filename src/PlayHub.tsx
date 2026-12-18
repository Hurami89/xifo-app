// PLAY (2.0, 2026-12-09): the games as tiles (Hurami's pixel-art cards, art/tiles: cut from his mock-up, pixelized). A tap opens the game; the top bar's back arrow comes back here. Every
// game that was opened stays running behind the tiles (fishing and crafting go on), as before.
import React from 'react';
import { Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, T } from './ui';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'gb' | 'wx';
// (2026-12-18) Gambits: its card is being painted. Until assets/art/tile_gb.png is there (900 x 780, like the others) the
// tile shows its name only; then this line becomes  const TILE_GB = require('../assets/art/tile_gb.png');
const TILE_GB: any = null;
export const GAMES: { id: Game; label: string; sub: string; art: any }[] = [
  { id: 'fish', label: 'Fishing', sub: 'Bring your catch home', art: require('../assets/art/tile_fish.png') },
  { id: 'craft', label: 'Craftzilla', sub: 'Craft with Biscuit', art: require('../assets/art/tile_craft.png') },
  { id: 'vent', label: 'Ventures', sub: 'Send your squad to camp', art: require('../assets/art/tile_vent.png') },
  { id: 'tm', label: 'Cards', sub: 'Play Tetra Master', art: require('../assets/art/tile_tm.png') },
  { id: 'cb', label: 'Crystal Boy', sub: 'Play handheld games', art: require('../assets/art/tile_cb.png') },
  { id: 'gb', label: 'Gambits', sub: "Test: edit your squad's Rule Sets", art: TILE_GB },
  { id: 'wx', label: 'Weather', sub: "Check the forecast", art: require('../assets/art/tile_wx.png') },
];

// The original 150 x 130 cards include their own lettering. Clip to the painting, leaving
// titles and descriptions to native text at the player's preferred font size.
const pixels = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as ImageStyle) : undefined;

export default function PlayHub({ open, running }: { open: (g: Game) => void; running: Partial<Record<Game, boolean>> }) {
  const { width, fontScale } = useWindowDimensions();
  const two = Math.min(width, 560) >= 340 * Math.max(1, fontScale / 1.12);
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.grid}>
        {GAMES.map((g) => (
          <Pressable key={g.id} onPress={() => open(g.id)} accessibilityRole="button"
            accessibilityLabel={g.label + '. ' + g.sub + (running[g.id] ? '. Opened' : '')}
            style={({ pressed }) => [st.tile, { width: two ? '48.5%' : '100%' }, pressed && st.pressed]}>
            <View style={st.art}>
              {g.art ? <Image source={g.art} accessible={false} style={[st.painting, pixels]} resizeMode="stretch" /> : null}
              {g.id === 'craft' ? (
                <View pointerEvents="none" style={st.artisan}>
                  <Image source={require('../assets/craft/biscuit.png')} accessible={false} resizeMode="stretch"
                    style={[st.holdPose, pixels]} />
                </View>
              ) : null}
              {running[g.id] ? <View style={st.marker}><View style={st.gem} /></View> : null}
            </View>
            <LinearGradient colors={C.name === 'aero' ? ['#175FAD', '#123C7B'] : C.titleGrad as any} style={st.caption}>
              <T style={st.title}>{g.label}</T>
              <T style={st.sub}>{g.sub}</T>
            </LinearGradient>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { borderRadius: 6, borderWidth: 1, borderColor: C.heroEdge, overflow: 'hidden', backgroundColor: C.winBg },
  pressed: { opacity: .85, transform: [{ scale: .98 }] },
  art: { width: '100%', aspectRatio: 138 / 76, overflow: 'hidden', backgroundColor: C.winOuter },
  painting: { position: 'absolute', width: '108.7%', height: '171.06%', top: '-8%', left: '-4.35%' },
  // First 64 × 80 frame of the workshop sheet on the 138 × 76 visible tile.
  artisan: { position: 'absolute', top: '-7.9%', left: 0, width: '46.38%', height: '105.26%', overflow: 'hidden' },
  holdPose: { width: '700%', height: '100%' },
  caption: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, borderTopColor: C.heroEdge, borderTopWidth: 1 },
  title: { fontFamily: C.titleFont, color: C.titleText, fontSize: 16, letterSpacing: .3 },
  sub: { fontFamily: F.reg, color: C.titleText, marginTop: 2, fontSize: 13.5, lineHeight: 17, opacity: .96 },
  marker: { position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(8,13,38,.85)', padding: 4, borderWidth: 1, borderColor: '#F0D699', transform: [{rotate:'45deg'}] },
  gem: { backgroundColor: '#FFDC82', width: 6, height: 6 },
});
