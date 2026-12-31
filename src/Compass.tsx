import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {F, T} from './ui';
import {useVentureFocus} from './ventures/playback';
import {DAYS, DAY_ELEMENT, ELEMENT_COLORS, moonOf, vanaClock, DAY_MS, dayStartMs} from './weather/engine';

// The visible half of a lunar sphere is a semicircle plus or minus the projected terminator ellipse.
function Moon({pct,waxing}:{pct:number;waxing:boolean}) {
  const w = 16 * Math.abs(pct-50) / 50;
  return <View accessible={false} style={st.disk}>
    <View style={[st.half,waxing ? {right:0} : {left:0}]} />
    <View style={{position:'absolute',left:0,width:16,height:16,borderRadius:8,
      transform:[{scaleX:w/16}],backgroundColor:pct>=50 ? '#FFE8B9' : '#344762'}} />
  </View>;
}
function useAlmanac(active:boolean) {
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
  return {time,moon,day,hhmm};
}

export function PlayClock({active}:{active:boolean}) {
  const {day,hhmm,moon}=useAlmanac(active);
  return <View style={[st.inline, {flexWrap:'wrap', gap:6}]}>
    <T style={st.compact}>{day} · {hhmm}</T>
    <View style={[st.inline, {gap:4}]}>
      <Moon pct={moon.pct} waxing={moon.waxing} />
      <T style={st.compact}>{moon.pct}%</T>
    </View>
  </View>;
}

export function Almanac({active, forecast, wide=false}:{active:boolean;forecast:()=>void;wide?:boolean}) {
  const {time,moon,day,hhmm}=useAlmanac(active);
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
      <T style={st.forecast}>Forecast ›</T>
    </View>
  </Pressable>;
}

const st=StyleSheet.create({
  almanac:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',minHeight:48,paddingVertical:7,paddingHorizontal:14,
    borderTopColor:'#384E65',borderTopWidth:1,backgroundColor:'#10243A',columnGap:12,rowGap:4},
  inline:{flexDirection:'row',alignItems:'center',gap:8},
  compact:{fontFamily:F.semi,color:'#E1EBFC',fontSize:13,fontVariant:['tabular-nums']},
  stone:{width:8,height:8,transform:[{rotate:'45deg'}],marginRight:2},
  date:{fontFamily:F.semi,color:'#DAE7F3',fontSize:14},
  time:{fontFamily:F.bold,fontSize:15,color:'#FFF1D3',fontVariant:['tabular-nums']},
  forecast:{fontFamily:F.semi,fontSize:13,color:'#AEE5EF',marginLeft:4},
  disk:{width:16,height:16,borderRadius:8,backgroundColor:'#344762',overflow:'hidden'},
  half:{position:'absolute',width:8,height:16,backgroundColor:'#FFE8B9'},
});
