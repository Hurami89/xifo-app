// PLAY (2.0, 2026-12-09): the games as tiles. A tap opens the game; the top bar's back arrow comes back here. Every
// game that was opened stays running behind the tiles (fishing and crafting go on), as before.
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C, F, T } from './ui';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'wx';
export const GAMES: { id: Game; label: string; sub: string; art: any }[] = [
  { id: 'fish', label: 'Fishing', sub: 'Fish on the go; the catch goes home', art: require('../assets/art/tile_fish.jpg') },
  { id: 'craft', label: 'Craftzilla', sub: 'Biscuit crafts with your materials', art: require('../assets/art/tile_craft.jpg') },
  { id: 'vent', label: 'Ventures', sub: 'Send your squad on adventures', art: require('../assets/art/tile_vent.jpg') },
  { id: 'tm', label: 'Cards', sub: 'Tetra Master with your collection', art: require('../assets/art/tile_tm.jpg') },
  { id: 'cb', label: 'Crystal Boy', sub: 'The goblin handheld and its games', art: require('../assets/art/tile_cb.jpg') },
  { id: 'wx', label: 'Weather', sub: "Vana'diel's weather and the moogle", art: require('../assets/art/tile_wx.jpg') },
];

export default function PlayHub({ open, running }: { open: (g: Game) => void; running: Partial<Record<Game, boolean>> }) {
  const { width } = useWindowDimensions();
  const two = Math.min(width, 560) >= 340;
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.grid}>
        {GAMES.map((g) => (
          <Pressable key={g.id} onPress={() => open(g.id)} accessibilityRole="button" accessibilityLabel={`${g.label}. ${g.sub}`}
            style={({ pressed }) => [st.tile, { width: two ? '48.5%' : '100%' }, pressed && { opacity: 0.85 }]}>
            <View style={st.artBox}><Image source={g.art} style={{ width: '100%', height: '100%' }} resizeMode="cover" /></View>
            <View style={st.text}>
              <T style={st.label} numberOfLines={1}>{g.label}</T>
              <T style={st.sub} numberOfLines={2}>{g.sub}</T>
            </View>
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
  tile: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.paneBg, borderWidth: 1, borderColor: C.paneEdge },
  artBox: { width: '100%', aspectRatio: 3 / 2, overflow: 'hidden' },
  text: { paddingHorizontal: 10, paddingVertical: 8 },
  label: { fontFamily: F.bold, fontSize: 16, color: C.accent },
  sub: { fontSize: 12.5, lineHeight: 16, color: C.dim, minHeight: 32 },
  dot: { position: 'absolute', top: 8, right: 8, width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)' },
});
