import React from 'react';
import { Animated, Easing, Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, T } from './ui';
import { useSceneryMotion } from './scenery';

export type Game = 'fish' | 'craft' | 'stable' | 'vent' | 'tm' | 'cb' | 'gb' | 'wx';
type Activity = { id: Game; label: string; sub: string; frame: number | 'stable'; color: string };
export const GAMES: Activity[] = [
  { id: 'vent', label: 'Ventures', sub: 'Send your squad out', frame: 2, color: '#FFDB8C' },
  { id: 'fish', label: 'Fishing', sub: 'Bring your catch home', frame: 0, color: '#70EEE1' },
  { id: 'craft', label: 'Craftzilla', sub: 'Craft at the forge', frame: 1, color: '#FFB37C' },
  { id: 'stable', label: 'Chocobo Raising', sub: 'Tend the stable with Biscuit', frame: 'stable', color: '#FFD479' },
  { id: 'tm', label: 'Cards', sub: 'Play Tetra Master', frame: 3, color: '#DBA6FF' },
  { id: 'cb', label: 'Crystal Boy', sub: 'Play handheld games', frame: 4, color: '#86DEFF' },
  { id: 'gb', label: 'Gambits', sub: "Set your squad's rules", frame: 5, color: '#FFA290' },
  { id: 'wx', label: 'Weather', sub: 'Check the forecast', frame: 6, color: '#BFB5FF' },
];

// Two columns, four rows. Share one decoded image. Inset every crop by half
// a percent of the tile so fractional device pixels cannot show the next scene.
const atlas = require('../assets/art/adventure-deck.png');
const pixels = Platform.OS === 'web' ? ({ imageRendering:'pixelated' } as ImageStyle) : undefined;
function Scene({ frame, split, compact }: { frame:Activity['frame']; split:boolean; compact:boolean }) {
  return (
    <View pointerEvents="none" style={[st.frame, split && st.heroArt, compact && st.thumbnail]}>
      {frame === 'stable' ?
        <Image accessible={false} fadeDuration={0} source={require('../assets/stable/tile.png')} resizeMode="cover"
          style={[{width:'100%',height:'100%'}, pixels]} /> :
      <Image accessible={false} fadeDuration={0} source={atlas} resizeMode="stretch" resizeMethod="scale"
        style={[st.sheet, pixels, {
          left: `${-.5 - (frame % 2) * 101}%`, top: `${-.5 - Math.floor(frame / 2) * 101}%`,
        }]} />}
      {split && C.name === 'dark' && <LinearGradient colors={['#14253B', '#14253B00']} start={{x:0,y:0}} end={{x:1,y:0}}
        style={st.blend} />}
    </View>
  );
}

function ActivityCard({ item, open, hero, split, compact, wide, motion }: {
  item:Activity; open:(g:Game)=>void; hero:boolean; split:boolean; compact:boolean; wide:boolean; motion:boolean;
}) {
  const [focused, setFocused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const {color, label, sub, frame, id} = item;
  const interactiveEdge = C.name === 'aero' ? C.link : color;
  const edge = focused ? C.link : hovered ? interactiveEdge : hero ? C.accent : C.paneEdge;
  return (
    <Pressable onPress={() => open(id)} accessibilityRole="button"
      accessibilityLabel={label + '. ' + sub + (id === 'gb' ? '. Test' : '')}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [st.card, split && st.hero, compact && st.compact,
        {borderColor: pressed && !focused ? interactiveEdge : edge}, pressed && (motion ? st.pressedMotion : st.pressed)]}>
      <LinearGradient colors={C.name === 'dark' ? ['#172B43', '#101E31'] : [C.btnGrad[0], C.btnGrad[1], C.btnGrad[2]]}
        style={StyleSheet.absoluteFill} />
      <Scene frame={frame} split={split} compact={compact} />
      {id === 'gb' && <View style={st.tag}><T style={st.tagText}>Test</T></View>}
      <View style={[st.copy, (split || compact) && st.centerCopy, split && st.heroCopy, wide && st.roomy]}>
        <View style={st.labels}>
          <T style={[st.title, hero && st.heroTitle, hero && wide && st.heroTitleWide]}>{label}</T>
          <T style={st.sub}>{sub}</T>
        </View>
        <T accessible={false} importantForAccessibility="no" allowFontScaling={false} style={st.arrow}>›</T>
      </View>
    </Pressable>
  );
}

export default function PlayHub({open, wide=false, active=true}: {
  wide?:boolean; active?:boolean; open:(g:Game)=>void;
}) {
  const {width, fontScale} = useWindowDimensions();
  const columns = width < 360 || fontScale > 1.28 ? 1 : wide ? 3 : 2;
  const {motion} = useSceneryMotion(active);
  const sweep = React.useRef(new Animated.Value(1)).current;
  const cards = React.useMemo(() => GAMES.map((_, i) => {
    const start = i * .035;
    const reveal = (from:number, to:number) => sweep.interpolate({
      inputRange:[start,start+.62],outputRange:[from,to],extrapolate:'clamp',
    });
    return {opacity:reveal(.88,1),transform:[{translateY:reveal(6,0)}]};
  }),[sweep]);
  React.useEffect(() => {
    if (!motion) { sweep.setValue(1); return; }
    sweep.setValue(0);
    const show = Animated.timing(sweep, {
      toValue:1, duration:320, easing:Easing.out(Easing.quad), isInteraction:false, useNativeDriver:Platform.OS !== 'web',
    });
    show.start();
    return () => show.stop();
  },[motion,sweep]);

  const tile = (item:Activity, i:number) => (
    <Animated.View key={item.id} style={[i > 0 && st.cell,cards[i]]}>
      <ActivityCard item={item} open={open} wide={wide} motion={motion} hero={i === 0}
        split={i === 0 && width >= 390 && fontScale <= 1.15}
        compact={i > 0 && (columns === 1 || i === GAMES.length - 1) && fontScale < 1.45} />
    </Animated.View>
  );
  const rows = [];
  for (let i=1; i<GAMES.length; i+=columns) {
    rows.push(<View key={GAMES[i].id} style={st.row}>
      {GAMES.slice(i,i+columns).map((g,j)=>tile(g,i+j))}
    </View>);
  }
  return (
    <ScrollView style={st.scroll} contentContainerStyle={[st.grid,wide && st.gridWide]}>
      {tile(GAMES[0],0)}
      {rows}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  scroll:{flex:1},
  grid:{width:'100%',maxWidth:1000,alignSelf:'center',gap:12,padding:14,paddingBottom:22},
  gridWide:{gap:16,padding:20,paddingBottom:30},
  row:{flexDirection:'row',gap:12},
  cell:{flex:1,minWidth:0},
  card:{flexGrow:1,borderRadius:14,borderWidth:2,overflow:'hidden',backgroundColor:C.winOuter},
  hero:{flexDirection:'row-reverse',alignItems:'center'},
  compact:{flexDirection:'row',alignItems:'center',paddingLeft:8,paddingVertical:5},
  pressedMotion:{transform:[{scale:.985}],opacity:.92},
  pressed:{opacity:.84},
  frame:{width:'100%',aspectRatio:2,overflow:'hidden',backgroundColor:'#10243A'},
  heroArt:{width:'54%'},
  thumbnail:{width:'31%',borderRadius:6},
  sheet:{position:'absolute',width:'202%',height:'404%'},
  blend:{position:'absolute',top:0,bottom:0,left:0,width:'18%'},
  copy:{flexGrow:1,flexShrink:1,minWidth:0,minHeight:77,flexDirection:'row',alignItems:'flex-start',gap:8,padding:12},
  centerCopy:{alignItems:'center'},
  heroCopy:{width:'46%',paddingVertical:9},
  roomy:{paddingHorizontal:16,paddingVertical:15},
  labels:{flex:1,minWidth:0,gap:3},
  title:{fontFamily:F.bold,color:C.ink,fontSize:18},
  heroTitle:{fontFamily:C.titleFont,color:C.accent,fontSize:22},
  heroTitleWide:{fontSize:32},
  sub:{fontFamily:F.reg,color:C.name === 'online' ? C.btnText : C.dim,fontSize:14,lineHeight:19},
  arrow:{alignSelf:'center',color:C.accent,fontFamily:F.semi,fontSize:23,lineHeight:25},
  tag:{position:'absolute',left:7,top:7,paddingHorizontal:6,paddingVertical:2,borderWidth:1,borderColor:'#D2AD68',
    borderRadius:4,backgroundColor:'#101D38'},
  tagText:{fontFamily:F.bold,fontSize:11,textTransform:'uppercase',letterSpacing:.6,color:'#FFE2A0'},
});
