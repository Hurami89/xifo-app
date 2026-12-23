import React from 'react';
import { Animated, Easing, Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { F, T } from './ui';
import { useSceneryMotion } from './scenery';

export type Game = 'fish' | 'craft' | 'vent' | 'tm' | 'cb' | 'gb' | 'wx';
type Activity = { id: Game; label: string; sub: string; frame: number; color: string };
export const GAMES: Activity[] = [
  { id: 'vent', label: 'Ventures', sub: 'Send your squad out', frame: 2, color: '#FFDB8C' },
  { id: 'fish', label: 'Fishing', sub: 'Bring your catch home', frame: 0, color: '#70EEE1' },
  { id: 'craft', label: 'Craftzilla', sub: 'Craft with Biscuit', frame: 1, color: '#FFB37C' },
  { id: 'tm', label: 'Cards', sub: 'Play Tetra Master', frame: 3, color: '#DBA6FF' },
  { id: 'cb', label: 'Crystal Boy', sub: 'Play handheld games', frame: 4, color: '#86DEFF' },
  { id: 'gb', label: 'Gambits', sub: "Set your squad's rules", frame: 5, color: '#FFA290' },
  { id: 'wx', label: 'Weather', sub: 'Check the forecast', frame: 6, color: '#BFB5FF' },
];

// Two columns, four rows. Share one decoded image. Inset every crop by half
// a percent of the tile so fractional device pixels cannot show the next scene.
const atlas = require('../assets/art/adventure-deck.png');
const pixels = Platform.OS === 'web' ? ({ imageRendering:'pixelated' } as ImageStyle) : undefined;
function Scene({ frame, landscape }: { frame:number; landscape:boolean }) {
  return (
    <View pointerEvents="none" style={[st.frame, landscape && st.landscape]}>
      <Image accessible={false} fadeDuration={0} source={atlas} resizeMode="stretch" resizeMethod="scale"
        style={[st.sheet, pixels, {
          left: `${-.5 - (frame % 2) * 101}%`, top: `${-.5 - Math.floor(frame / 2) * 101}%`,
        }]} />
      {landscape && <LinearGradient colors={['#0E223B', '#0E223B00']} start={{x:0,y:0}} end={{x:1,y:0}}
        style={st.blend} />}
    </View>
  );
}

function ActivityCard({ item, open, landscape, wide, motion }: {
  item:Activity; open:(g:Game)=>void; landscape:boolean; wide:boolean; motion:boolean;
}) {
  const [focus, setFocus] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  const glow = focus || hover;
  const {color, label, sub, frame, id} = item;
  return (
    <Pressable onPress={() => open(id)} accessibilityRole="button"
      accessibilityLabel={label + '. ' + sub + (id === 'gb' ? '. Test' : '')}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      style={({pressed}) => [st.card, landscape && st.hero, (glow || pressed) && {borderColor:color},
        pressed && (motion ? {transform:[{scale:.976}]} : {opacity:.75})]}>
      <LinearGradient colors={landscape ? ['#183A5A','#0D1D37'] : ['#1D3857','#0A192E']} style={StyleSheet.absoluteFill}/>
      <Scene frame={frame} landscape={landscape} />
      {!landscape && <View style={[st.rule, {backgroundColor:color}]} />}
      {id === 'gb' && <View style={st.tag}><T style={st.tagText}>Test</T></View>}
      <View style={[st.copy,landscape && st.heroCopy,wide && st.roomy]}>
        {landscape && <View style={st.constellation}>
          <View style={st.gem} /><View style={st.thread} /><View style={st.star} />
        </View>}
        <View style={st.name}>
          <T style={[st.title,{fontSize:landscape ? (wide ? 34 : 23) : wide ? 23 : 19, color:glow ? color : '#FFF2D2'}]}>{label}</T>
          {!landscape && <View style={[st.cursor, {borderLeftColor:color}]}/>}
        </View>
        <T style={[st.sub,wide && st.subWide]}>{sub}</T>
      </View>
    </Pressable>
  );
}

export default function PlayHub({open, wide=false, active=true}: {
  wide?:boolean; active?:boolean; open:(g:Game)=>void;
}) {
  const {width,fontScale} = useWindowDimensions();
  const columns = width < 340 || fontScale > 1.28 ? 1 : wide ? 3 : 2;
  const {motion} = useSceneryMotion(active);
  const sweep = React.useRef(new Animated.Value(1)).current;
  const cards = React.useMemo(() => GAMES.map((_, i) => {
    const start = i * .06;
    const reveal = (from:number, to:number) => sweep.interpolate({
      inputRange:[start,start+.62],outputRange:[from,to],extrapolate:'clamp',
    });
    return {opacity:reveal(.8,1),transform:[{translateY:reveal(9,0)}]};
  }),[sweep]);
  React.useEffect(() => {
    if (!motion) { sweep.setValue(1); return; }
    sweep.setValue(0);
    const show = Animated.timing(sweep, {
      toValue:1, duration:430, easing:Easing.out(Easing.quad), isInteraction:false, useNativeDriver:Platform.OS !== 'web',
    });
    show.start();
    return () => show.stop();
  },[motion,sweep]);

  const tile = (item:Activity, i:number) => (
    <Animated.View key={item.id} style={[i > 0 && st.cell,cards[i]]}>
      <ActivityCard item={item} open={open} wide={wide} motion={motion} landscape={i===0 && columns>1}/>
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
  grid:{width:'100%',maxWidth:990,alignSelf:'center',gap:10,padding:11,paddingBottom:19},
  gridWide:{gap:14,padding:16,paddingBottom:26},
  row:{flexDirection:'row',gap:10},
  cell:{flex:1,minWidth:0},
  card:{flexGrow:1,borderRadius:8,borderWidth:1.5,borderColor:'#526C88',overflow:'hidden',backgroundColor:'#0E223B'},
  hero:{borderColor:'#C7A265',flexDirection:'row-reverse',alignItems:'center'},
  frame:{width:'100%',aspectRatio:2,overflow:'hidden',backgroundColor:'#102844'},
  landscape:{width:'60%'},
  sheet:{position:'absolute',width:'202%',height:'404%'},
  blend:{position:'absolute',top:0,bottom:0,left:0,width:'20%'},
  rule:{height:1,opacity:.8},
  copy:{flexGrow:1,paddingHorizontal:10,paddingTop:7,paddingBottom:9,justifyContent:'center',gap:2},
  heroCopy:{width:'40%',paddingHorizontal:13,paddingVertical:11},
  roomy:{paddingHorizontal:16,paddingVertical:12},
  constellation:{flexDirection:'row',gap:7,alignItems:'center',marginVertical:6,marginLeft:2},
  gem:{width:8,height:8,backgroundColor:'#FFDB8C',transform:[{rotate:'45deg'}]},
  thread:{height:1,width:'46%',backgroundColor:'#CC995E'},
  star:{width:4,height:4,backgroundColor:'#FFDB8C',transform:[{rotate:'45deg'}]},
  name:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:3},
  title:{fontFamily:'Pixel-Bold',flexShrink:1,textShadowRadius:1,textShadowOffset:{width:0,height:2},textShadowColor:'#00102B'},
  sub:{fontFamily:F.reg,color:'#C6D9EC',fontSize:13,lineHeight:17},
  subWide:{fontSize:15,lineHeight:19},
  cursor:{width:0,height:0,borderTopWidth:4,borderBottomWidth:4,borderLeftWidth:6,borderColor:'transparent'},
  tag:{position:'absolute',left:7,top:7,paddingHorizontal:6,paddingVertical:2,borderWidth:1,borderColor:'#D2AD68',
    borderRadius:4,backgroundColor:'#101D38'},
  tagText:{fontFamily:F.bold,fontSize:11,textTransform:'uppercase',letterSpacing:.6,color:'#FFE2A0'},
});
