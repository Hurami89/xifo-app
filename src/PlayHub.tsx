import React from 'react';
import { Animated, BackHandler, Easing, Image, ImageStyle, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, Icon, T } from './ui';
import { useSceneryMotion } from './scenery';
import { SquadLandscape } from './SquadLandscape';
import { PlayClock } from './Compass';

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

const actions: Record<Game, string> = {
  vent: 'Choose squad', fish: 'View fishing spot', craft: 'Visit the forge', stable: 'Visit stable',
  tm: 'View deck', cb: 'View library', gb: 'View rules', wx: 'View forecast',
};

// Two columns, four rows. Share one decoded image. Inset every crop by half
// a percent of the tile so fractional device pixels cannot show the next scene.
const atlas = require('../assets/art/adventure-deck.png');
const pixels = Platform.OS === 'web' ? ({ imageRendering:'pixelated' } as ImageStyle) : undefined;
function Scene({ frame }: { frame:Activity['frame'] }) {
  return (
    <View pointerEvents="none" style={st.frame}>
      {frame === 'stable' ?
        <Image accessible={false} fadeDuration={0} source={require('../assets/stable/tile.png')} resizeMode="cover"
          style={[{width:'100%',height:'100%'}, pixels]} /> :
      <Image accessible={false} fadeDuration={0} source={atlas} resizeMode="stretch" resizeMethod="scale"
        style={[st.sheet, pixels, {
          left: `${-.5 - (frame % 2) * 101}%`, top: `${-.5 - Math.floor(frame / 2) * 101}%`,
        }]} />}
    </View>
  );
}

function TestTag() {
  return <View style={st.tag}><T style={st.tagText}>Test</T></View>;
}

function ActivityCard({ item, open, hero, flat, wide, motion, active, width }: {
  item:Activity; open:(g:Game)=>void; hero:boolean; flat:boolean; wide:boolean; motion:boolean; active:boolean; width:number;
}) {
  const [focused, setFocused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const {color, label, sub, frame, id} = item;
  const interactiveEdge = C.name === 'aero' ? C.link : color;
  const edge = focused ? C.link : hovered ? interactiveEdge : hero ? C.accent : C.name === 'dark' ? '#445D77' : C.paneEdge;
  const narrow = width < 366;
  const titleSize = wide ? 19 : Math.max(14, Math.min(16.5, width * (narrow ? .0435 : .0412)));
  const heroSize = wide ? 34 : Math.min(id === 'stable' ? 23 : 28, width * .073);
  return (
    <Pressable onPress={() => open(id)} accessibilityRole="button"
      accessibilityLabel={label + '. ' + sub + (id === 'gb' ? '. Test' : '') + (hero ? '. Pinned. ' + actions[id] : '')}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [st.card, hero && st.hero, hero && wide && st.heroWide, flat && st.flat,
        {borderColor: pressed && !focused ? interactiveEdge : edge}, pressed && (motion ? st.pressedMotion : st.pressed)]}>
      {hero ? <>
        {id === 'vent' ? <SquadLandscape /> :
          <View style={wide ? st.widePicture : StyleSheet.absoluteFill}><Scene frame={frame} /></View>}
        <LinearGradient colors={['#08172E', '#08172EE8', '#0B1A3185', '#0B1A3100']} locations={[0,.27,.49,.7]}
          start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
        <View style={st.inset} pointerEvents="none" />
        <View style={st.pinLine}>
          <Icon name="star" size={13} color={gold} />
          <T style={st.pinned}>PINNED</T>
          {id === 'gb' && <TestTag />}
        </View>
        <T style={[st.heroTitle, {fontSize:heroSize}, id === 'stable' && !wide && st.long]}>{label}</T>
        <LinearGradient colors={C.primaryGrad as [string,string,...string[]]} style={[st.cta, narrow && st.ctaSmall]}>
          <T style={[st.action, narrow && {fontSize:14}]}>{actions[id]}</T>
          <Icon name="arrow" size={17} color={C.primaryText} />
        </LinearGradient>
      </> : <>
        <View style={flat ? st.stripArt : st.tileArt}><Scene frame={frame} /></View>
        {flat ?
          <LinearGradient colors={['#0B1C34','#0B1C34F0','#0A17342B','#0A173499']} locations={[0,.28,.80,1]}
            start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} /> :
          <LinearGradient colors={['#07142600','#07142616','#071426C9','#091929']} locations={[0,.50,.77,.89]}
            style={StyleSheet.absoluteFill} />}
        {id === 'gb' && !flat && <View style={st.corner}><TestTag /></View>}
        <View style={[st.copy, narrow && st.narrowCopy, flat && st.flatCopy]}>
          <View style={st.labels}>
            <View style={st.pinLine}>
              <T style={[st.title,{fontSize:titleSize}]}>{label}</T>
              {flat && id === 'gb' && <TestTag />}
            </View>
            {flat && (id === 'wx' ? <PlayClock active={active} /> : <T style={st.sub}>{sub}</T>)}
          </View>
          <Icon name="right" size={narrow ? 14 : 16} color={gold} />
        </View>
      </>}
    </Pressable>
  );
}

export function PinPicker({pinned, onPin, close}: {pinned:Game; onPin:(g:Game)=>void; close:()=>void}) {
  const [focused,setFocused] = React.useState<Game>();
  const cancel = React.useRef<React.ComponentRef<typeof Pressable>>(null);
  React.useEffect(() => {
    if (Platform.OS === 'web') {
      cancel.current?.focus();
      const escape = (e:KeyboardEvent) => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown',escape);
      return () => document.removeEventListener('keydown',escape);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {close(); return true;});
    return () => subscription.remove();
  }, [close]);
  return (
    <ScrollView style={st.scroll} contentContainerStyle={st.picker}>
      <View style={[st.heading, C.name === 'aero' && st.lightHeading]}>
        <T accessibilityRole="header" style={st.sectionTitle}>Pin an activity</T>
        <Pressable ref={cancel} accessibilityRole="button" onPress={close}
          style={({pressed})=>[st.change,pressed && st.pressed]}>
          <T style={st.changeText}>Cancel</T>
        </Pressable>
      </View>
      <View style={st.options}>
        {GAMES.map(({id,label,sub,frame}) => {
          const selected = id === pinned;
          return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected}}
            accessibilityLabel={'Pin ' + label + '. ' + sub + (id === 'gb' ? '. Test' : '')}
            onFocus={()=>setFocused(id)} onBlur={()=>setFocused(undefined)}
            style={({pressed})=>[st.option,selected && st.chosen,pressed && st.pressed,focused === id && st.focused]}
            onPress={()=>{onPin(id);close();}}>
            <View style={st.thumb}><Scene frame={frame} /></View>
            <View style={st.labels}>
              <View style={st.pinLine}>
                <T style={[st.optionName,selected && {color:C.accent}]}>{label}</T>
                {id === 'gb' && <TestTag />}
              </View>
              <T style={st.hint}>{sub}</T>
            </View>
            {selected ? <Icon name="check" size={18} color={C.accent} /> :
              <T allowFontScaling={false} style={st.mark}>☆</T>}
          </Pressable>;
        })}
      </View>
    </ScrollView>
  );
}

export default function PlayHub({open, wide=false, active=true, pinned, onPin}: {
  wide?:boolean; active?:boolean; open:(g:Game)=>void; pinned:Game; onPin:(g:Game)=>void;
}) {
  const {width, fontScale} = useWindowDimensions();
  const [picking,setPicking] = React.useState(false);
  const trigger = React.useRef<React.ComponentRef<typeof Pressable>>(null);
  const close = React.useCallback(() => {
    setPicking(false);
    if (Platform.OS === 'web') requestAnimationFrame(() => trigger.current?.focus());
  }, []);
  React.useEffect(() => { if (!active) setPicking(false); }, [active]);
  const columns = width < 310 || fontScale > 1.28 ? 1 : wide || width >= 610 ? 3 : 2;
  const narrow = width < 366;
  const favorite = GAMES.find(item=>item.id === pinned) || GAMES[0];
  const others = GAMES.filter(item=>item !== favorite);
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

  if (picking) return <PinPicker pinned={favorite.id} onPin={onPin} close={close} />;
  const tile = (item:Activity, i:number) => (
    <Animated.View key={item.id} style={[i > 0 && i < others.length && st.cell,cards[i]]}>
      <ActivityCard item={item} open={open} wide={wide} motion={motion} hero={i === 0}
        width={width} active={active} flat={i > 0 && (columns === 1 || i === others.length)} />
    </Animated.View>
  );
  const rows = [];
  // Leave the final activity full width. The six remaining cards divide into
  // one, two or three columns without an orphan at any breakpoint.
  const gap = narrow ? 8 : wide ? 14 : 10;
  for (let i=0; i<others.length-1; i+=columns) {
    rows.push(<View key={others[i].id} style={[st.row, {gap, marginBottom:gap},
      columns === 1 ? st.single : columns === 3 ? st.desktopRow : st.phoneRow]}>
      {others.slice(i,i+columns).map((g,j)=>tile(g,i+j+1))}
    </View>);
  }
  return (
    <ScrollView style={st.scroll} contentContainerStyle={[st.grid,narrow && st.tight,wide && st.gridWide]}>
      {tile(favorite,0)}
      <View style={[st.heading, C.name === 'aero' && st.lightHeading]}>
        <T accessibilityRole="header" style={st.sectionTitle}>Activities</T>
        <View style={st.rule}><View style={st.jewel}/></View>
        <Pressable ref={trigger} onPress={()=>setPicking(true)} accessibilityRole="button"
          accessibilityLabel="Change pin" style={({pressed})=>[st.change,pressed && st.pressed]}>
          <Icon name="pin" size={15} color={st.changeText.color} />
          <T style={st.changeText}>Change pin</T>
        </Pressable>
      </View>
      {rows}
      {tile(others[others.length-1],others.length)}
    </ScrollView>
  );
}

const gold = C.name === 'aero' ? '#FFE2A0' : C.accent;
const st = StyleSheet.create({
  scroll:{flex:1},
  grid:{flexGrow:1,width:'100%',maxWidth:1000,alignSelf:'center',paddingHorizontal:14,paddingBottom:14},
  tight:{paddingHorizontal:10,paddingBottom:12},
  gridWide:{padding:18,paddingTop:12},
  row:{flexDirection:'row',flexGrow:1},
  single:{minHeight:70},
  phoneRow:{flexBasis:94,maxHeight:168},
  desktopRow:{flexBasis:126,maxHeight:196},
  cell:{flex:1,minWidth:0},
  card:{flexGrow:1,borderRadius:12,borderWidth:1,overflow:'hidden',backgroundColor:'#0B1C34',justifyContent:'flex-end'},
  hero:{minHeight:162,alignItems:'flex-start',justifyContent:'center',paddingHorizontal:15,paddingVertical:11},
  heroWide:{minHeight:204,paddingHorizontal:24},
  widePicture:{position:'absolute',top:0,bottom:0,left:'33%',right:0},
  inset:{position:'absolute',top:4,bottom:4,left:4,right:4,borderColor:'#FFDF972D',borderWidth:1,borderRadius:8},
  pinLine:{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'},
  pinned:{fontFamily:F.bold,fontSize:11,letterSpacing:1.5,color:gold},
  heroTitle:{fontFamily:C.titleFont,color:'#FFF7E4',marginTop:4,textShadowColor:'#020A17',textShadowOffset:{width:0,height:2},textShadowRadius:5},
  long:{maxWidth:167},
  cta:{marginTop:12,backgroundColor:C.chipOn,minHeight:44,borderColor:C.primaryBorder,borderWidth:1,borderRadius:9,
    flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:14,paddingVertical:6,gap:9,maxWidth:'100%'},
  ctaSmall:{paddingHorizontal:10,gap:6},
  action:{fontFamily:F.bold,fontSize:15,color:C.primaryText,flexShrink:1},
  pressedMotion:{transform:[{scale:.985}],opacity:.92},
  pressed:{opacity:.84},
  frame:{position:'absolute',left:0,right:0,top:0,bottom:0,overflow:'hidden',backgroundColor:'#10243A'},
  sheet:{position:'absolute',width:'202%',height:'404%'},
  tileArt:{position:'absolute',left:0,right:0,top:0,bottom:'12%'},
  stripArt:{position:'absolute',width:'77%',aspectRatio:2,right:0,top:'50%',transform:[{translateY:'-50%'}]},
  flat:{minHeight:65,justifyContent:'center'},
  copy:{flexDirection:'row',alignItems:'center',paddingLeft:11,paddingRight:10,paddingBottom:8,gap:3},
  narrowCopy:{paddingLeft:8,paddingRight:7},
  flatCopy:{paddingVertical:7,paddingHorizontal:14},
  labels:{flex:1,minWidth:0,gap:2},
  title:{color:'#FFF',fontFamily:F.bold,flexShrink:1,textShadowColor:'#001020',textShadowOffset:{width:0,height:1},textShadowRadius:4},
  sub:{fontFamily:F.reg,fontSize:13,color:'#E1EBFC'},
  corner:{position:'absolute',left:7,top:7},
  tag:{paddingHorizontal:5,paddingVertical:1,borderWidth:1,borderColor:'#D2AD68',
    borderRadius:4,backgroundColor:'#101D38'},
  tagText:{fontFamily:F.bold,fontSize:10,textTransform:'uppercase',letterSpacing:.6,color:'#FFE2A0'},
  heading:{minHeight:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'},
  lightHeading:{backgroundColor:C.menuBg,borderRadius:8,paddingHorizontal:10},
  sectionTitle:{fontFamily:C.titleFont,fontSize:16,color:C.accent},
  rule:{height:1,backgroundColor:C.paneEdge,flex:1,justifyContent:'center'},
  jewel:{width:5,height:5,backgroundColor:C.accent,transform:[{rotate:'45deg'}]},
  change:{minHeight:44,minWidth:44,justifyContent:'center',flexDirection:'row',alignItems:'center',gap:6},
  changeText:{color:C.link,fontFamily:F.semi,fontSize:14},
  picker:{width:'100%',maxWidth:600,alignSelf:'center',paddingHorizontal:14,paddingBottom:18},
  options:{borderRadius:12,overflow:'hidden',borderColor:C.paneEdge,borderWidth:1,backgroundColor:C.menuBg},
  option:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:10,minHeight:62,
    paddingVertical:8,borderBottomWidth:1,borderBottomColor:C.rowLine},
  chosen:{backgroundColor:C.rowPressed,borderLeftWidth:3,borderLeftColor:C.accent,paddingLeft:7},
  focused:{borderWidth:2,borderColor:C.link,borderBottomColor:C.link,borderLeftColor:C.link},
  optionName:{fontFamily:F.bold,fontSize:15,color:C.menuText,flexShrink:1},
  mark:{color:C.accent,fontSize:18},
  hint:{fontSize:13,color:C.menuSub},
  thumb:{width:'22%',maxWidth:84,aspectRatio:1.7,overflow:'hidden',borderRadius:7},
});
