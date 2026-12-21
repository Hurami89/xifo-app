import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, ImageStyle, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ART, C, F, T } from './ui';
import { useSceneryMotion, views } from './scenery';

const classicTitles = ['XI Forever Offline', 'Windurst Waters', 'La Theine Plateau', 'Bastok Markets', 'Northern San d’Oria'];
const pixel = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as ImageStyle) : undefined;
const turn = (i:number, count:number) => (i + count) % count;

// Keep the loaded picture mounted under its successor until the successor has decoded.
// A keyed layer owns its fade. Rapid paging disposes obsolete loads and callbacks.
function Picture({ source, pending, motion, done, classic }: {
  source: ImageSourcePropType; pending: boolean; motion: boolean; done: () => void; classic: boolean;
}) {
  const alpha = useRef(new Animated.Value(pending ? 0 : 1)).current;
  const [ready, setReady] = useState(!pending);
  const [failed, setFailed] = useState(false);
  const commit = useRef(done);
  commit.current = done;
  useEffect(() => {
    if (!pending || !ready) return;
    if (!motion) {
      alpha.setValue(1);
      commit.current();
      return;
    }
    const fade = Animated.timing(alpha, {
      duration: 550, toValue: 1, easing: Easing.inOut(Easing.quad),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    let live = true;
    fade.start(({finished}) => { if (live && finished) commit.current(); });
    return () => { live = false; fade.stop(); };
  }, [alpha, motion, pending, ready]);
  return <Animated.View style={[StyleSheet.absoluteFill,{opacity:alpha}]}>
    <Image source={failed ? ART.wallpaper : source} resizeMode="cover" fadeDuration={0}
      accessible={false} style={[st.image, classic && C.name === 'dark' && pixel]}
      onLoad={() => setReady(true)} onError={() => { if (failed) setReady(true); else setFailed(true); }} />
  </Animated.View>;
}

function Reel({ active, gallery, wide=false }: { active:boolean; gallery:boolean; wide?:boolean }) {
  const { motion, reduced } = useSceneryMotion(active);
  const [current, setCurrent] = useState(0);
  const [target, setTarget] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = gallery ? views.length : ART.banners.length;
  const title = gallery ? views[current].title : C.name === 'dark' ? classicTitles[current] : 'XI Forever Offline';
  const change = (direction:number) => {
    setPaused(true);
    setTarget(index => turn(index + direction, total));
  };
  useEffect(() => {
    if (!motion || paused || current !== target || total < 2) return;
    const timer = setTimeout(() => setTarget(turn(current + 1, total)), 8000);
    return () => clearTimeout(timer);
  }, [motion, paused, current, target, total]);

  return <View style={[st.hero, wide && gallery && {aspectRatio:3.32,minHeight:228,maxHeight:312}, !gallery && C.name !== 'dark' && {aspectRatio:2.5}]}>
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" onPress={() => change(1)}
      accessibilityLabel={title + ', ' + (current + 1) + ' of ' + total}
      accessibilityHint="Show the next picture and pause the slideshow">
      {(current === target ? [current] : [current, target]).map(i =>
        <Picture key={i} source={gallery ? views[i].source : ART.banners[i]} pending={i !== current}
          motion={motion} classic={!gallery} done={() => setCurrent(i)} />)}
      <LinearGradient pointerEvents="none" colors={['transparent','rgba(4,15,30,.26)','rgba(3,12,27,.96)']}
        locations={[0,.44,1]} style={st.shade} />
      <View pointerEvents="none" style={[st.caption,wide && {left:28,bottom:31}]}>
        {gallery && <View style={st.region}>
          <View style={st.gem}/><T style={st.regionName} numberOfLines={1} maxFontSizeMultiplier={1.25}>VANA’DIEL</T>
        </View>}
        {(gallery || C.name === 'dark') && <T style={[st.place,wide && {fontSize:38} ]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{title}</T>}
      </View>
      <View pointerEvents="none" style={[st.dots,wide && {left:29,bottom:19}]}>
        {Array.from({length:total},(_,i) => <View key={i} style={[st.step, i === current && st.selected]} />)}
      </View>
    </Pressable>
    <View pointerEvents="box-none" style={st.controls}>
      <View pointerEvents="none" style={st.controlBg}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous picture" onPress={() => change(-1)}
        style={({pressed})=>[st.control,pressed && st.down]}><T allowFontScaling={false} style={st.arrow}>‹</T></Pressable>
      {!reduced && <Pressable accessibilityRole="button" accessibilityLabel={paused ? 'Resume slideshow' : 'Pause slideshow'}
        onPress={() => setPaused(v => !v)} style={({pressed})=>[st.control,pressed && st.down]}>
        {paused ? <View style={st.play}/> : <View style={st.pause}><View style={st.bar}/><View style={st.bar}/></View>}
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel="Next picture" onPress={() => change(1)}
        style={({pressed})=>[st.control,pressed && st.down]}><T allowFontScaling={false} style={st.arrow}>›</T></Pressable>
    </View>
  </View>;
}

export default function Vista({active, gallery, wide}: { active:boolean; gallery:boolean; wide?:boolean }) {
  return <Reel key={gallery ? 'scenery' : 'classic'} active={active} gallery={gallery} wide={wide}/>;
}

const st = StyleSheet.create({
  hero: { width:'100%', aspectRatio:1.88, minHeight:174, overflow:'hidden', backgroundColor:C.winOuter },
  image:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  shade:{position:'absolute',bottom:0,left:0,right:0,height:'81%'},
  caption:{position:'absolute',bottom:23,left:17,right:12},
  region:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:1},
  gem:{width:6,height:6,transform:[{rotate:'45deg'}],backgroundColor:'#F6D995',borderWidth:1,borderColor:'#FFF2C5'},
  regionName:{fontFamily:F.bold,fontSize:10,letterSpacing:2.1,color:'#F8D693',textShadowColor:'#031233',textShadowRadius:3,textShadowOffset:{width:0,height:1}},
  place:{fontFamily:C.titleFont,fontSize:24,letterSpacing:.1,color:'#FFF7E2',textShadowColor:'#06112B',textShadowRadius:2,textShadowOffset:{width:0,height:1}},
  dots:{position:'absolute',left:18,width:124,bottom:14,flexDirection:'row',gap:5},
  step:{height:2,flex:1,backgroundColor:'rgba(175,203,238,.41)',borderRadius:1},
  selected:{backgroundColor:'#FFDA90'},
  controls:{position:'absolute',right:6,top:5,flexDirection:'row'},
  controlBg:{position:'absolute',left:4,right:4,top:6,bottom:6,borderRadius:17,backgroundColor:'rgba(2,11,30,.59)',borderWidth:1,borderColor:'rgba(223,235,255,.31)'},
  control:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:22},
  down:{backgroundColor:'rgba(13,46,91,.94)'},
  arrow:{fontFamily:F.bold,color:'#FFF8E2',fontSize:25,lineHeight:30,marginTop:-3},
  pause:{flexDirection:'row',gap:4},
  bar:{height:12,width:3,borderRadius:1,backgroundColor:'#FFF7DF'},
  play:{width:0,height:0,borderTopWidth:7,borderBottomWidth:7,borderLeftWidth:11,borderColor:'transparent',borderLeftColor:'#FFF7DF',marginLeft:3},
});
