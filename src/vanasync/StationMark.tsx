import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { F } from '../ui';

// The same record label identifies the station in Play, the dock and the full player.
export function StationMark({ large = false, diameter }: { large?: boolean; diameter?: number }) {
  const size = diameter ?? (large ? 78 : 38);
  const circle = (r: number) => ({width:size*r, height:size*r, borderRadius:size*r/2});
  return <LinearGradient accessible={false} colors={['#527497','#141F46','#050D24','#253865','#050B20']}
    start={{x:0,y:0}} end={{x:.84,y:1}} style={[circle(1),st.disc]}>
    {[.91,.82,.73].map((r,i) => <View key={r} style={[circle(r),st.groove,
      {borderColor:i === 0 ? '#9DAED64D' : '#BAC7EB26'}]} />)}
    <LinearGradient colors={['#FCE4A7','#EDB658']} style={[circle(.62),st.label]}>
      <View style={st.signal}>
        {[.048,.087,.14,.071,.10,.048].map((v,i) => <View key={i}
          style={{width:size*.031,height:size*v,marginHorizontal:size*.011,backgroundColor:'#172952'}} />)}
      </View>
      <Text allowFontScaling={false} style={{fontFamily:F.bold,color:'#08122D',fontSize:size*.185,
        lineHeight:size*.22,letterSpacing:size*.009}}>VSR</Text>
    </LinearGradient>
  </LinearGradient>;
}

const st = StyleSheet.create({
  disc:{alignItems:'center',justifyContent:'center',borderColor:'#F6DE9F',borderWidth:1},
  groove:{position:'absolute',borderWidth:1},
  label:{alignItems:'center',justifyContent:'center'},
  signal:{flexDirection:'row',alignItems:'center'},
});
