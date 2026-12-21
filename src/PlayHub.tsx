// Play keeps the original cards available alongside the screenshot set.
import React from 'react';
import { Animated, Easing, Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, T } from './ui';
import { gameViews, useSceneryMotion } from './scenery';
import { StationMark } from './vanasync/StationMark';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'gb' | 'wx';
export const GAMES: { id: Game; label: string; sub: string; art: any }[] = [
  { id: 'fish', label: 'Fishing', sub: 'Bring your catch home', art: require('../assets/art/tile_fish.png') },
  { id: 'craft', label: 'Craftzilla', sub: 'Craft with Biscuit', art: require('../assets/art/tile_craft.png') },
  { id: 'vent', label: 'Ventures', sub: 'Send your squad out', art: require('../assets/art/tile_vent.png') },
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

export default function PlayHub({ open, listening, openRadio, wide=false, gallery = C.name === 'dark', active = true }: {
  wide?: boolean; gallery?: boolean; active?: boolean;
  open: (g: Game) => void; listening?: boolean; openRadio: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const two = Math.min(width, 560) >= 340 * Math.max(1, fontScale / 1.12);
  const four = wide && width >= 1010 && fontScale<=1.16;
  const [viewport, measure]=React.useState(0);
  const short = two && !wide && width<460 && fontScale<=1.12;
  const compactHeight = viewport ? Math.min(194,Math.max(148,Math.floor((viewport-74)/4))) : 160;
  const [focus, setFocus] = React.useState('');
  const { motion } = useSceneryMotion(active);
  const sweep = React.useRef(new Animated.Value(1)).current;
  const cards = React.useMemo(() => tiles.map((_, i) => {
    const start = i * .058;
    const reveal = (from:number, to:number) => sweep.interpolate({
      inputRange: [start, start + .58], outputRange:[from, to], extrapolate:'clamp',
    });
    return {opacity:reveal(.82, 1), transform:[{translateY:reveal(6, 0)}]};
  }),[sweep]);
  React.useEffect(() => {
    if (!motion) { sweep.setValue(1); return; }
    sweep.setValue(0);
    const show = Animated.timing(sweep, {
      toValue:1, duration:410, easing:Easing.out(Easing.quad), isInteraction:false, useNativeDriver:Platform.OS !== 'web',
    });
    show.start();
    return () => show.stop();
  },[motion, sweep, gallery]);
  return (
    <ScrollView onLayout={e=>measure(e.nativeEvent.layout.height)} contentContainerStyle={[st.wrap,wide && {padding:22}]}>
      <View style={[st.grid,wide && {rowGap:18}]}>
        {tiles.map((g, i) => {
          const shot = gallery ? gameViews[g.id] : undefined;
          const active = g.id === 'vs' && listening;
          const tag = active ? 'Playing' : g.id === 'gb' ? 'Test' : '';
          return (
            <Animated.View key={g.id} style={[{width:four ? '23.8%' : two ? '48.5%' : '100%'}, cards[i]]}>
            <Pressable onPress={() => g.id === 'vs' ? openRadio() : open(g.id)} accessibilityRole="button"
              onFocus={() => setFocus(g.id)} onBlur={() => setFocus('')}
              accessibilityLabel={g.label + '. ' + g.sub + (tag ? '. ' + tag : '')}
              style={({pressed,hovered}:any) => [st.tile,!!shot && {minHeight:wide?Math.min(254, width*.2):short?compactHeight:two?182:166},
                (active || hovered) && st.active,focus === g.id && st.focus,pressed && st.pressed]}>
              {shot ? <>
                <Image source={shot} accessible={false} style={st.full} resizeMode="cover" />
                <LinearGradient pointerEvents="none" colors={['rgba(3,13,23,.02)','rgba(3,13,23,.12)','rgba(4,14,29,.92)','#060F20']}
                  locations={[0,.36,.81,1]} style={StyleSheet.absoluteFill} />
                <View style={{flex:1,minHeight:68}}/>
                <View style={[st.legend,wide && {padding:16}]}>
                  <T style={[st.title,{fontSize:wide ? 20 : 16,color:'#FFE4AD'}]}>{g.label}</T>
                  <T style={[st.sub,wide && {fontSize:15,lineHeight:21}]}>{short && g.id==='vs' ? 'Music & podcasts' : short && g.id==='cb' ? 'Handheld games' : g.sub}</T>
                </View>
                {tag ? <View style={st.marker}><T style={st.tag}>{tag}</T></View> : null}
              </> : <>
              <View style={st.art}>
                {g.id === 'vs' ? <>
                  <Image source={require('../assets/art/vista_moon.png')} style={[st.full,pixels]} resizeMode="cover" accessible={false} />
                  <LinearGradient colors={['rgba(11,17,52,.08)','rgba(8,11,34,.57)']} style={StyleSheet.absoluteFill} />
                  <StationMark diameter={two && width < 412 ? 68 : 79} />
                </> : g.id === 'gb' ? <Formation /> :
                  <Image source={g.art} accessible={false} style={[st.painting,pixels]} resizeMode="stretch" />}
                {!shot && g.id === 'craft' && <View pointerEvents="none" style={st.artisan}>
                  <Image source={require('../assets/craft/biscuit.png')} accessible={false} resizeMode="stretch" style={[st.holdPose,pixels]} />
                </View>}
                <LinearGradient pointerEvents="none" colors={['transparent','rgba(4,10,31,.42)']} style={st.rim} />
                {tag ? <View style={st.marker}><T style={st.tag}>{tag}</T></View> : null}
              </View>
              <LinearGradient colors={C.name === 'aero' ? ['#175FAD','#123C7B'] : C.titleGrad as any} style={st.caption}>
                <T style={st.title}>{g.label}</T>
                <T style={st.sub}>{g.sub}</T>
              </LinearGradient>
              </>}
            </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 13, paddingBottom: 24 },
  legend:{paddingHorizontal:12,paddingTop:6,paddingBottom:13},
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  full: { ...StyleSheet.absoluteFill, width:'100%',height:'100%' },
  sprite: {position:'absolute', aspectRatio:144/100, overflow:'hidden'},
  active: { borderColor:'#F9D68B' },
  focus: { borderColor:'#8CE9FF' },
  rim: {position:'absolute',left:0,right:0,bottom:0,height:'28%'},
  tile: { flexGrow:1, borderRadius: 13, borderWidth: 1, borderColor: C.heroEdge, overflow: 'hidden', backgroundColor: C.winBg },
  pressed: { opacity: .85, transform: [{ scale: .98 }] },
  art: { width: '100%', alignItems:'center', justifyContent:'center', aspectRatio: 138 / 76, overflow: 'hidden', backgroundColor: C.winOuter },
  painting: { position: 'absolute', width: '108.7%', height: '171.06%', top: '-8%', left: '-4.35%' },
  // First 64 × 80 frame of the workshop sheet on the 138 × 76 visible tile.
  artisan: { position: 'absolute', top: '-7.9%', left: 0, width: '46.38%', height: '105.26%', overflow: 'hidden' },
  holdPose: { width: '700%', height: '100%' },
  caption: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, borderTopColor: C.heroEdge, borderTopWidth: 1 },
  title: { fontFamily: C.titleFont, color: C.titleText, fontSize: 16, letterSpacing: .3 },
  sub: { fontFamily: F.reg, color: '#E1ECFF', marginTop: 2, fontSize: 13.5, lineHeight: 17, opacity: .96 },
  marker: { position:'absolute',top:6,right:6,backgroundColor:'#0B1333ED',borderRadius:4,
    paddingHorizontal:6,paddingVertical:3,borderWidth:1,borderColor:'#DDB775' },
  tag: {fontFamily:F.bold,color:'#FFE6A8',fontSize:11,letterSpacing:.6,textTransform:'uppercase'},
});
