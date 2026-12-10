// PLAY > Crystal Boy (2.0): the goblin handheld. Phase 5 of the 2.0 plan draws the Crystal Boy with real buttons and
// plays the kit's own games (Legend of Jueno, Dragonland) with saves synced with the PC; until then this says so.
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { T, Win } from './ui';

export default function CrystalBoyScreen({ active }: { active: boolean }) {
  void active;
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <Win title="Crystal Boy">
        <T style={st.p}>The Crystal Boy is on its way to the app: the handheld with its real buttons, Legend of Jueno and
          Dragonland, and your saves going back and forth with your PC.</T>
      </Win>
    </ScrollView>
  );
}

const st = StyleSheet.create({ wrap: { padding: 10 }, p: { fontSize: 14.5, lineHeight: 21 } });
