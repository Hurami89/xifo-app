// Pixel lighting and foam layers for all the fishing spots. All cells use the same camera grid as the lake.
import React from 'react';
import { Image, ImageSourcePropType, Platform, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { TimeOfDay } from './vanatime';

const TIDES = require('../../assets/angler/tides.png');
const PATH = require('../../assets/angler/path.png');
const RIG = require('../../assets/angler/rig.png');
const pixels: { imageRendering?: 'pixelated' } = Platform.OS === 'web' ? { imageRendering: 'pixelated' } : {};

function Cell({src, index, cols, rows, x, y, w, h, P, opacity = 1}: {
  src: ImageSourcePropType; index:number; cols:number; rows:number; x:number; y:number; w:number; h:number; P:number; opacity?:number;
}) {
  const width=Math.round(w*P), height=Math.round(h*P);
  return <View pointerEvents="none" style={{position:'absolute',left:Math.round(x*P),top:Math.round(y*P),width,height,overflow:'hidden',opacity}}>
    <Image source={src} accessible={false} fadeDuration={0} resizeMode="stretch"
      style={{...pixels,position:'absolute',width:width*cols,height:height*rows,left:-(index%cols)*width,top:-Math.floor(index/cols)*height}}/>
  </View>;
}

export function Rig({frame,x,y,P,k=1,opacity}: {frame:number;x:number;y:number;P:number;k?:number;opacity?:number}) {
  return <Cell src={RIG} index={frame} cols={8} rows={6} x={x-24*k} y={y-16*k} w={48*k} h={32*k} P={P} opacity={opacity}/>;
}

// Place a light only in known open sky. Enclosed forests, towns and caves keep their painted lighting.
const skyX:Record<number,number> = {
  100:129, 102:97, 103:102, 106:95, 107:92, 111:98, 113:156, 115:94,
  118:95, 120:96, 125:151, 126:94, 3:99, 46:103, 47:103, 58:103, 59:103, 220:98, 221:98,
};

export const Tide = React.memo(function Tide({zone,hz,tod,cave,frame,P}: {
  zone:number;hz:number;tod:TimeOfDay;cave:boolean;frame:number;P:number;
}){
  const night=tod==='night',warm=tod==='dawn'||tod==='dusk';
  const x=cave?undefined:skyX[zone];
  const colors:[string,string,string]=cave?['#4fe8ff0c','#09385816','#0418314d']
    :night?['#90a1ef24','#23347829','#03092766']
    :warm?['#ffbb6a47','#bc6d8a1f','#18154052']:['#75f9e527','#007caa1a','#03254855'];
  return <>
    {x!=null && <Rig frame={night?32:warm?34:33} x={x} y={warm?15:11} P={P} k={warm?1.3:1} opacity={tod==='day'?.68:.98}/>}
    <LinearGradient colors={colors} style={{position:'absolute',left:0,right:0,top:hz*P,bottom:0}}/>
    <Cell src={TIDES} index={frame%16} cols={4} rows={4} x={0} y={hz} w={240} h={126-hz} P={P}
      opacity={cave?.47:night?.55:.85}/>
    {x!=null&&<Cell src={PATH} index={(night?0:warm?32:16)+frame%16} cols={8} rows={6} x={x-44} y={hz}
      w={88} h={126-hz} P={P} opacity={tod==='day'?.64:.96}/>}
  </>;
});

// Thin lacquered tip, brass guides and an inset highlight on the cane. Each link follows
// two samples of the bent rod, so guides and the winding spool stay attached during a tug.
export type Point = {x:number;y:number};
export function Cane({rod,P,reel}:{rod:Point[];P:number;reel:number}) {
  const n=rod.length-1;
  const links:React.ReactNode[]=[];
  for(let i=0;i<n;i++){
    const a=rod[i],b=rod[i+1],dx=b.x-a.x,dy=b.y-a.y;
    const thick=i<5?4.5:i<10?3.3:i<15?2.4:i<20?1.7:1;
    const guide=i===4||i===6||i===10||i===15||i===20||i===n-1;
    const h=thick*P,w=(Math.hypot(dx,dy)+thick*.52)*P;
    links.push(<View key={i} style={{position:'absolute',left:(a.x+b.x)*P*.5-w*.5,top:(a.y+b.y)*P*.5-h*.5,
      width:w,height:h,transform:[{rotate:Math.atan2(dy,dx)+'rad'}],backgroundColor:i>=20?'#493238':'#261c28'}}>
      {i<20&&<View style={{position:'absolute',left:0,right:0,top:h*.19,height:h*.57,
        backgroundColor:i<4?'#925632':i<6?'#443347':'#b66b30',borderBottomWidth:i<15?Math.max(.6,P*.65):0,borderBottomColor:i<4?'#dd9350':'#ffd789'}}/>}
      {guide&&<View style={{position:'absolute',right:0,top:-.45*P,width:Math.max(1.6,thick*.8)*P,height:h+.9*P,backgroundColor:'#e8a047',
        borderRightWidth:Math.max(1,P*.65),borderColor:'#fff1bd'}}/>}
    </View>);
  }
  const hub=rod[Math.round(n*.205)];
  return <>{links}<Rig frame={((Math.floor(reel*4/Math.PI)%8)+8)%8} x={hub.x-5} y={hub.y+1} P={P} k={.87}/></>;
}
