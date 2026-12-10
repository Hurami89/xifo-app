// PLAY (2.0, 2026-12-09): the games as tiles (Hurami's pixel-art cards, art/tiles: cut from his mock-up, pixelized). A tap opens the game; the top bar's back arrow comes back here. Every
// game that was opened stays running behind the tiles (fishing and crafting go on), as before.
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C } from './ui';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'wx';
export const GAMES: { id: Game; label: string; sub: string; art: any }[] = [
  { id: 'fish', label: 'Fishing', sub: 'Fish on the go; the catch goes home', art: require('../assets/art/tile_fish.png') },
  { id: 'craft', label: 'Craftzilla', sub: 'Biscuit crafts with your materials', art: require('../assets/art/tile_craft.png') },
  { id: 'vent', label: 'Ventures', sub: 'Send your squad on adventures', art: require('../assets/art/tile_vent.png') },
  { id: 'tm', label: 'Cards', sub: 'Tetra Master with your collection', art: require('../assets/art/tile_tm.png') },
  { id: 'cb', label: 'Crystal Boy', sub: 'The goblin handheld and its games', art: require('../assets/art/tile_cb.png') },
  { id: 'wx', label: 'Weather', sub: "Vana'diel's weather and the moogle", art: require('../assets/art/tile_wx.png') },
];

export default function PlayHub({ open, running }: { open: (g: Game) => void; running: Partial<Record<Game, boolean>> }) {
  const { width } = useWindowDimensions();
  const two = Math.min(width, 560) >= 340;
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.grid}>
        {GAMES.map((g) => (
          <Pressable key={g.id} onPress={() => open(g.id)} accessibilityRole="button" accessibilityLabel={`${g.label}. ${g.sub}`}
            style={({ pressed }) => [st.tile, { width: two ? '48.5%' : '100%' }, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
            {/* (2026-12-09, Hurami's pixel cards) the frame, title and line are part of the picture */}
            <View style={st.art}><Image source={g.art} style={st.fill} resizeMode="contain" /></View>
            {running[g.id] ? <View style={[st.dot, { backgroundColor: C.dotOn }]} accessibilityLabel="open" /> : null}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: {},
  art: { width: '100%', aspectRatio: 150 / 130 },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  dot: { position: 'absolute', top: 14, right: 14, width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)' },
});
