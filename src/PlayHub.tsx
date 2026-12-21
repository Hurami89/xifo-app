// PLAY (2.0, 2026-12-09): the games as tiles (Hurami's pixel-art cards, art/tiles: cut from his mock-up, pixelized). A tap opens the game; the top bar's back arrow comes back here. Every
// game that was opened stays running behind the tiles (fishing and crafting go on), as before.
import React from 'react';
import { Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, T } from './ui';
import { StationMark } from './vanasync/StationMark';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'gb' | 'wx';
export const GAMES: { id: Game; label: string; sub: string; art: any }[] = [
  { id: 'fish', label: 'Fishing', sub: 'Bring your catch home', art: require('../assets/art/tile_fish.png') },
  { id: 'craft', label: 'Craftzilla', sub: 'Craft with Biscuit', art: require('../assets/art/tile_craft.png') },
  { id: 'vent', label: 'Ventures', sub: 'Send your squad to camp', art: require('../assets/art/tile_vent.png') },
  { id: 'tm', label: 'Cards', sub: 'Play Tetra Master', art: require('../assets/art/tile_tm.png') },
  { id: 'cb', label: 'Crystal Boy', sub: 'Play handheld games', art: require('../assets/art/tile_cb.png') },
  { id: 'gb', label: 'Gambits', sub: "Set your squad's rules", art: null },
  { id: 'wx', label: 'Weather', sub: "Check the forecast", art: require('../assets/art/tile_wx.png') },
];

// The original 150 x 130 cards include their own lettering. Clip to the painting, leaving
// titles and descriptions to native text at the player's preferred font size.
const pixels = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as ImageStyle) : undefined;

// Use the first frame of the existing six-by-two squad sheets for Gambits.
function Formation() {
  return <View style={StyleSheet.absoluteFill} accessible={false}>
    <Image source={require('../assets/ventures/bg/ronfaure.png')} resizeMode="cover" style={[st.full, pixels]} />
    <LinearGradient colors={['rgba(3,13,35,.08)','rgba(3,13,35,.42)']} style={StyleSheet.absoluteFill} />
    {[require('../assets/ventures/gm/BLM_5.png'), require('../assets/ventures/gm/WHM_2.png'),
      require('../assets/ventures/gm/PLD_1.png')].map((src,i) => (
      <View key={i} style={[st.sprite,{height:i === 0 ? '85%' : i === 1 ? '113%' : '120%',
        left:i === 0 ? '-12%' : i === 1 ? '12%' : '37%', bottom:i === 1 ? '-6%' : '-13%'}]}>
        <Image source={src} resizeMode="stretch" style={[{width:'600%',height:'200%'},pixels]} />
      </View>
    ))}
  </View>;
}

const station = {id:'vs',label:'VanaSync',sub:'Radio, albums and podcasts',art:null} as const;
const tiles = [GAMES[0], station, ...GAMES.slice(1)];

export default function PlayHub({ open, listening, openRadio }: {
  open: (g: Game) => void; listening?: boolean; openRadio: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const two = Math.min(width, 560) >= 340 * Math.max(1, fontScale / 1.12);
  const [focus, setFocus] = React.useState('');
  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.grid}>
        {tiles.map(g => {
          const active = g.id === 'vs' && listening;
          const tag = active ? 'Playing' : g.id === 'gb' ? 'Test' : '';
          return (
            <Pressable key={g.id} onPress={() => g.id === 'vs' ? openRadio() : open(g.id)} accessibilityRole="button"
              onFocus={() => setFocus(g.id)} onBlur={() => setFocus('')}
              accessibilityLabel={g.label + '. ' + g.sub + (tag ? '. ' + tag : '')}
              style={({pressed}) => [st.tile,{width:two ? '48.5%' : '100%'},active && st.active,
                focus === g.id && st.focus,pressed && st.pressed]}>
              <View style={st.art}>
                {g.id === 'vs' ? <>
                  <Image source={require('../assets/art/vista_moon.png')} style={[st.full,pixels]} resizeMode="cover" accessible={false} />
                  <LinearGradient colors={['rgba(11,17,52,.08)','rgba(8,11,34,.57)']} style={StyleSheet.absoluteFill} />
                  <StationMark diameter={two && width < 412 ? 68 : 79} />
                </> : g.id === 'gb' ? <Formation /> :
                  <Image source={g.art} accessible={false} style={[st.painting,pixels]} resizeMode="stretch" />}
                {g.id === 'craft' && <View pointerEvents="none" style={st.artisan}>
                  <Image source={require('../assets/craft/biscuit.png')} accessible={false} resizeMode="stretch" style={[st.holdPose,pixels]} />
                </View>}
                {tag ? <View style={st.marker}><T style={st.tag}>{tag}</T></View> : null}
              </View>
              <LinearGradient colors={C.name === 'aero' ? ['#175FAD','#123C7B'] : C.titleGrad as any} style={st.caption}>
                <T style={st.title}>{g.label}</T>
                <T style={st.sub}>{g.sub}</T>
              </LinearGradient>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  full: { ...StyleSheet.absoluteFill, width:'100%',height:'100%' },
  sprite: {position:'absolute', aspectRatio:144/100, overflow:'hidden'},
  active: { borderColor:'#F9D68B' },
  focus: { borderColor:'#8CE9FF',borderWidth:2 },
  tile: { borderRadius: 10, borderWidth: 1, borderColor: C.heroEdge, overflow: 'hidden', backgroundColor: C.winBg },
  pressed: { opacity: .85, transform: [{ scale: .98 }] },
  art: { width: '100%', alignItems:'center', justifyContent:'center', aspectRatio: 138 / 76, overflow: 'hidden', backgroundColor: C.winOuter },
  painting: { position: 'absolute', width: '108.7%', height: '171.06%', top: '-8%', left: '-4.35%' },
  // First 64 × 80 frame of the workshop sheet on the 138 × 76 visible tile.
  artisan: { position: 'absolute', top: '-7.9%', left: 0, width: '46.38%', height: '105.26%', overflow: 'hidden' },
  holdPose: { width: '700%', height: '100%' },
  caption: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, borderTopColor: C.heroEdge, borderTopWidth: 1 },
  title: { fontFamily: C.titleFont, color: C.titleText, fontSize: 16, letterSpacing: .3 },
  sub: { fontFamily: F.reg, color: C.titleText, marginTop: 2, fontSize: 13.5, lineHeight: 17, opacity: .96 },
  marker: { position:'absolute',top:6,right:6,backgroundColor:'#0B1333ED',borderRadius:4,
    paddingHorizontal:6,paddingVertical:3,borderWidth:1,borderColor:'#DDB775' },
  tag: {fontFamily:F.bold,color:'#FFE6A8',fontSize:11,letterSpacing:.6,textTransform:'uppercase'},
});
