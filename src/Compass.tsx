import React, {useEffect, useRef, useState} from 'react';
import {Image, Pressable, StyleSheet, useWindowDimensions, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {C, F, T} from './ui';
import {Game, GAMES} from './PlayHub';
import {gameViews} from './scenery';
import {useVentureFocus} from './ventures/playback';
import {DAYS, DAY_ELEMENT, ELEMENT_COLORS, moonOf, vanaClock, DAY_MS, dayStartMs} from './weather/engine';
import {getJSON, setJSON} from './store';

export type Shortcut = Game | 'vs';
const quickKey = 'app.recentPlay';
const defaults: Shortcut[] = ['vent','fish','craft'];
export function quickList(ids: unknown): Shortcut[] {
  const valid = (id:unknown):id is Shortcut => id === 'vs' || GAMES.some(g => g.id === id);
  const recent = Array.isArray(ids) ? ids.filter(valid) : [];
  return Array.from(new Set([...recent, ...defaults])).slice(0,3);
}

// A late settings read cannot displace a game opened during startup.
export function useQuickPlay() {
  const [items, show] = useState(defaults);
  const last = useRef<Shortcut[] | null>(null);
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let live = true;
    getJSON<unknown>(quickKey, []).then(raw => {
      if (live && !last.current) { last.current = quickList(raw); show(last.current); }
    });
    return () => { live = false; };
  }, []);
  return {items, remember:(id:Shortcut)=>{
    const next = quickList([id, ...(last.current ?? defaults)]);
    last.current = next;
    show(next);
    writes.current = writes.current.then(()=>setJSON(quickKey,next));
  }};
}

// The visible half of a lunar sphere is a semicircle plus or minus the projected terminator ellipse.
function Moon({pct,waxing}:{pct:number;waxing:boolean}) {
  const w = 16 * Math.abs(pct-50) / 50;
  return <View accessible={false} style={st.disk}>
    <View style={[st.half,waxing ? {right:0} : {left:0}]} />
    <View style={{position:'absolute',left:0,width:16,height:16,borderRadius:8,
      transform:[{scaleX:w/16}],backgroundColor:pct>=50 ? '#FFE8B9' : '#344762'}} />
  </View>;
}
export function Almanac({active, forecast, wide=false}:{active:boolean;forecast:()=>void;wide?:boolean}) {
  const visible = useVentureFocus(active);
  const [time, set] = useState(()=>vanaClock());
  useEffect(()=>{
    if (!visible) return;
    let timer:ReturnType<typeof setTimeout>;
    const update=()=>{
      const now=Date.now();
      const t=vanaClock(now);
      set(t);
      const edge = dayStartMs(t.dayNo)+(t.hour*60+t.minute+1)*DAY_MS/1440;
      timer=setTimeout(update,Math.max(40, edge-now+8));
    };
    update();
    return ()=>clearTimeout(timer);
  },[visible]);
  const moon = moonOf(time.dayNo);
  const day = DAYS[time.weekday];
  const hhmm = [time.hour,time.minute].map(x=>String(x).padStart(2,'0')).join(':');
  return <Pressable onPress={forecast} accessibilityRole="button"
    accessibilityLabel={`Vana’diel time, ${day} ${hhmm}. ${moon.name}, ${moon.pct}%. Open weather`}
    style={({pressed})=>[st.almanac,pressed && {opacity:.68}]}>
    <View style={st.inline}>
      <View style={[st.stone,{backgroundColor:ELEMENT_COLORS[DAY_ELEMENT[time.weekday]]}]} />
      <T style={st.date}>{day}</T>
      <T style={st.time}>{hhmm}</T>
    </View>
    <View style={st.inline}>
      <Moon pct={moon.pct} waxing={moon.waxing} />
      {wide && <T style={st.date}>{moon.name}</T>}
      <T style={st.date}>{moon.pct}%</T>
      <T style={st.arrow}>›</T>
    </View>
  </Pressable>;
}

export function Shortcuts({items,open,all,wide}:{items:Shortcut[];open:(id:Shortcut)=>void;all:()=>void;wide:boolean}) {
  const {width,fontScale}=useWindowDimensions();
  const stack=width<354 || fontScale>1.22 || (width<405 && fontScale>1.06);
  return <View style={st.quick}>
    <View style={st.heading}>
      <T style={st.headingText}>Quick play</T><View style={st.rule}/>
      <Pressable accessibilityRole="button" accessibilityLabel="View all activities" onPress={all}
        style={({pressed})=>[st.all,pressed && {opacity:.7}]}><T style={st.more}>View all  ›</T></Pressable>
    </View>
    <View style={[st.row,stack && {flexDirection:'column'}]}>
      {items.map(id=>{
        const label = id==='vs'?'VanaSync':GAMES.find(g=>g.id===id)!.label;
        return <Pressable key={id} onPress={()=>open(id)} accessibilityRole="button" accessibilityLabel={'Open '+label}
          style={({pressed,hovered,focused}:any)=>[st.tile,stack ? {minHeight:66} : {flex:1,minHeight:wide?132:95},
            (hovered || focused) && {borderColor:'#F6D499'},pressed && {opacity:.8}]}>
          <Image accessible={false} resizeMode="cover" source={gameViews[id]} style={st.image}/>
          <LinearGradient colors={['rgba(1,9,21,0)','rgba(3,12,25,.16)','rgba(3,12,25,.96)']}
            locations={[0,.35,1]} style={StyleSheet.absoluteFill}/>
          <T style={[st.tileLabel,wide && width>=1160 && fontScale<=1.1 && {fontFamily:'Cinzel',fontSize:16,padding:11}]}>{label}</T>
        </Pressable>;
      })}
    </View>
  </View>;
}
const st=StyleSheet.create({
  quick:{marginBottom:16},
  row:{flexDirection:'row',gap:9},
  heading:{flexDirection:'row',alignItems:'center',gap:13,minHeight:48},
  headingText:{fontFamily:C.titleFont,color:C.onWall,fontSize:18,letterSpacing:.2},
  rule:{height:1,flex:1,backgroundColor:C.paneEdge,opacity:.55},
  all:{minHeight:44,justifyContent:'center'},
  more:{fontFamily:F.semi,fontSize:14,color:C.name==='dark'?C.link:C.onWall},
  tile:{overflow:'hidden',borderRadius:10,borderWidth:1,borderColor:C.heroEdge,backgroundColor:'#101A31',justifyContent:'flex-end'},
  image:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  tileLabel:{fontFamily:F.bold,fontSize:14,color:'#FFF5DE',padding:8,textShadowColor:'#000',textShadowRadius:5,textShadowOffset:{width:0,height:1}},
  almanac:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',minHeight:46,paddingVertical:4,paddingHorizontal:15,
    borderTopColor:'#384E65',borderTopWidth:1,backgroundColor:'#10243A',columnGap:8},
  inline:{flexDirection:'row',alignItems:'center',gap:8},
  stone:{width:8,height:8,transform:[{rotate:'45deg'}],marginRight:2},
  date:{fontFamily:F.semi,color:'#DAE7F3',fontSize:14},
  time:{fontFamily:F.bold,fontSize:15,color:'#FFF1D3',fontVariant:['tabular-nums']},
  arrow:{fontSize:21,color:'#90D4E3',lineHeight:24,marginLeft:3},
  disk:{width:16,height:16,borderRadius:8,backgroundColor:'#344762',overflow:'hidden'},
  half:{position:'absolute',width:8,height:16,backgroundColor:'#FFE8B9'},
});
