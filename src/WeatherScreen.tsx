// Biscuit presents a forecast built from the same Vana'diel weather tables used by the game.
// Only the presenter, wand and affected icons animate. Forecast probabilities are unchanged.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { F, T, Win } from './ui';
import { TH } from './theme';
import { useSceneryMotion } from './scenery';
import { getJSON, setJSON } from './store';
import {
  Chance, DAY_ELEMENT, DAY_MS, DAYS, ELEMENT_COLORS, ELEMENTS, WX_NAME, WxZone, ZONES, dayStartMs, elementOf, hunt, isDouble, oddsAt, oddsFor,
  moonOf, nextChange, vanaClock, zoneById,
} from './weather/engine';
import { ICON, INSET, MAP_H, MAP_W, DOG_COLS, DOG_ROWS, DOG_H, DOG_W, PICS, STATIONS } from './weather/art';
import cues from './weather/motion.json';

const PIXEL = 'Pixel';
const PIXEL_B = 'Pixel-Bold';
const AREAS = [...new Set(ZONES.map((z) => z.area))];
const native = Platform.OS !== 'web';

const QUIPS: Record<number,string[]> = {
    [-1]: ['A fine day for adventuring.', 'Perfect weather for a walk. Walk? WALK?!', 'Nothing to worry about out there.'],
    0: ['Bring something cold to drink.', 'Fire elementals are out in this.', 'Hot enough to roast a crawler.'],
    1: ["Don't forget an umbrella.", 'Water elementals are out splashing.', 'Puddles everywhere. I love puddles!'],
    2: ['Cover your eyes out there.', 'Earth elementals are stirring.', 'Sand gets into everything.'],
    3: ['Hold on to your hat.', 'Air elementals ride the breeze.', 'Perfect for flying a kite.'],
    4: ['Bundle up.', 'Ice elementals are out. Brrr.', 'Watch your footing on the ice.'],
    5: ['Stay off the hilltops.', 'Thunder elementals are crackling.', "I'll be under the bed if anyone needs me."],
    6: ['Pretty lights tonight.', 'Light elementals are glowing.', 'Sunglasses recommended.'],
    7: ['Keep a lantern handy.', 'Dark elementals are lurking.', 'Spooky out there.'],
};
const INTROS = ["Goood evening, Vana'diel! Biscuit here with your weather. Arf!", "It's Biscuit, live from the weather tower in Jeuno!",
                 "Woof! Time for the weather around Vana'diel. I'm Biscuit."];
const OUTROS = ["And that's the weather. Safe travels, adventurers! Arf!", 'Biscuit, signing off. Belly rubs welcome.',
                 'Remember: the sky keeps its own calendar. Even good boys get rained on.'];
const pick = <T,>(a: T[], seed: number) => a[Math.abs(seed) % a.length];

/** A line about one place today: the weather that takes most of the day, how much of it, a quip. The server's weather
 *  follows a fixed calendar (weather/engine.ts), so a percentage is a share of the day, not a chance. */
function report(z: WxZone, dayNo: number, seed: number): string {
  const o = oddsFor(z, dayNo);
  const top = o[0];
  const el = elementOf(top.wx);
  const pct = top.pct >= 100 ? 'all day' : `${top.pct}% of the day`;
  let s = `${z.name}: ${WX_NAME[top.wx].toLowerCase()}, ${pct}.`;
  const wild = o.find((c) => elementOf(c.wx) >= 0 && c !== top);
  if (wild && el < 0) {
    s += ` But watch for ${WX_NAME[wild.wx].toLowerCase()} (${wild.pct}% of the day)!`;
    return `${s} ${pick(QUIPS[elementOf(wild.wx)], seed)}`;
  }
  return `${s} ${pick(QUIPS[el] || QUIPS[-1], seed)}`;
}

/** The ticker: the day's element, the moon, and where each element's weather lasts longest today. */
function tickerText(dayNo: number): string {
  const bits: string[] = [];
  bits.push(`TODAY IS ${DAYS[dayNo % 8].toUpperCase()}`);
  const next = (dayNo + 1) % 8;
  bits.push(`TOMORROW: ${DAYS[next].toUpperCase()}`);
  { const m = moonOf(dayNo); bits.push(`MOON: ${m.name.toUpperCase()} ${m.pct}%`); }
  for (let el = 0; el < 8; el++) {
    const h = hunt(el, dayNo, 1).sort((a, b) => b.pct - a.pct)[0];
    if (h) bits.push(`${WX_NAME[h.wx].toUpperCase()} ${h.pct}% OF TODAY IN ${h.zone.name.toUpperCase()}`);
  }
  bits.push("VANA'DIEL'S WEATHER FOLLOWS A FIXED CALENDAR, SO THIS FORECAST IS EXACT");
  return bits.join('   *   ') + '   *   ';
}

// --------------------------------------------------------------------------- pixel pieces
/** One frame of a sprite sheet, drawn at P screen pixels per grid pixel. */
function Frame({ src, fw, fh, col, row, cols, rows, x, y, P: P0, scale = 1 }: {
  src: any; fw: number; fh: number; col: number; row: number; cols: number; rows: number; x: number; y: number; P: number; scale?: number;
}) {
  const P = P0 * scale;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: Math.round(x * P0), top: Math.round(y * P0), width: fw * P, height: fh * P, overflow: 'hidden' }}>
      <Image accessible={false} fadeDuration={0} source={src} resizeMode="stretch" style={[{ position: 'absolute', left: -col * fw * P, top: -row * fh * P, width: cols * fw * P,
        height: rows * fh * P }, st.crisp as any]} />
    </View>
  );
}

/** A weather icon (16x16 grid) at a size (screen pixels), animated with the shared beat. */
export function WxIcon({ wx, size, beat }: { wx: number; size: number; beat: number }) {
  const P = size / ICON;
  return (
    <View style={{ width: size, height: size }}>
      <Frame src={PICS.icons} fw={ICON} fh={ICON} col={beat % 2} row={wx} cols={2} rows={20} x={0} y={0} P={P} />
    </View>
  );
}

function useBeat(ms: number, running: boolean) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setBeat(n => 1 - n), ms);
    return () => clearInterval(id);
  }, [ms, running]);
  return running ? beat : 0;
}

function Ticker({ text, height, motion }: { text: string; height: number; motion: boolean }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!w || !motion) { x.setValue(0); return; }
    x.setValue(0);
    const a = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 22, easing: Easing.linear, useNativeDriver: native, isInteraction: false }));
    a.start();
    return () => a.stop();
  }, [w, text, motion]);
  return (
    <View style={[st.ticker, { height }]}>
      <View style={st.tickerTag}><Text style={[st.tickerTagText, { fontSize: height * 0.55 }]}>WEATHER NEWS</Text></View>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {!motion ? <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text style={[st.tickerText,{fontSize:height*.55,lineHeight:height}]}>{text}</Text>
        </ScrollView> : <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 40000, flexDirection: 'row', transform: [{ translateX: x }] }}>
          <Text onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[st.tickerText, { fontSize: height * 0.55, lineHeight: height }]}>{text}</Text>
          <Text style={[st.tickerText, { fontSize: height * 0.55, lineHeight: height }]}>{text}</Text>
        </Animated.View>}
      </View>
    </View>
  );
}

// --------------------------------------------------------------------------- the broadcast
// The map and captions share a segment age. Slow layers are supplied as children
// so the 20 fps presenter never rerenders the 22 station buttons or the forecasts.
type Beat = { kind: 'intro' | 'station' | 'outro'; station?: number; text: string };
type Station = (typeof STATIONS)[number];
const presenter = {x:261, y:162, scale:.78};
export function reportPose(cur: Beat, ms: number, reduced = false) {
  const age = Math.max(0, ms);
  const speech = cur.text.length * cues.typeMs;
  const pointing = cur.station != null;
  if (reduced) return pointing ? cues.hold[0] : cues.idle[0];
  if (age < speech) {
    const clip = pointing ? cues.point : cues.talk;
    const tick = Math.floor(age * cues.fps / 1000);
    const mid = Math.floor(clip.length / 2);
    // Play the windup once. The second half is the continuous speaking cycle.
    return clip[tick < clip.length ? tick : mid + (tick - clip.length) % (clip.length - mid)];
  }
  const tick = Math.floor((age - speech) * cues.fps / 1000);
  if (cur.kind === 'outro' && tick < cues.cheer.length) return cues.cheer[tick];
  const clip = pointing ? cues.hold : cues.idle;
  return clip[tick % clip.length];
}

export function starPosition(to: Station, pose: number[], u: number) {
  const x = presenter.x + (pose[2] - DOG_W / 2) * presenter.scale;
  const y = presenter.y - pose[1] + (pose[3] - DOG_H) * presenter.scale;
  const dx = to.x - x, dy = to.y - y;
  const arc = Math.min(22, .16 * Math.hypot(dx, dy));
  return [x + dx * u, Math.max(3, Math.min(MAP_H - 3, y + dy * u - 4 * arc * u * (1 - u)))];
}

function Wand({ to, age, P, pose }: { to: Station; age: number; P: number; pose: number[] }) {
  if (age >= cues.flightMs + cues.impactMs) return null;
  const dots: React.ReactNode[] = [];
  const pixel = (x:number,y:number,w:number,h:number,opacity:number,color='#FFE36A') =>
    dots.push(<View key={dots.length} style={{position:'absolute',left:Math.round((x-w)*P),top:Math.round((y-h)*P),
      width:Math.max(1,2*w*P),height:Math.max(1,2*h*P),opacity,backgroundColor:color}}/>);
  if (age < cues.flightMs) {
    for (let i = 3; i >= 0; i--) {
      const u = age / cues.flightMs - .045 * i;
      if (u < 0) continue;
      const [x,y] = starPosition(to,pose,u);
      const r=1.6-i*.25;
      if(i) pixel(x,y,r,r,1-i*.24);
      else { pixel(x,y,3,1,1); pixel(x,y,1,3,1); pixel(x,y,1,1,1,'#FFFFFF'); }
    }
  } else {
    const u=(age-cues.flightMs)/cues.impactMs;
    const radius=10+8*u,r=1.2-.6*u;
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      pixel(to.x+Math.cos(a)*radius,to.y+Math.sin(a)*radius,r,r,1-u);
    }
  }
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{dots}</View>;
}

function LiveShot({cur,motion,P,children}: {cur:Beat;motion:boolean;P:number;children:React.ReactNode}) {
  const [sample,draw] = useState<{line:Beat;ms:number}|null>(null);
  useEffect(()=>{
    if (!motion) { draw(null); return; }
    const origin = Date.now();
    const id=setInterval(()=>draw({line:cur,ms:Date.now()-origin}),1000/cues.fps);
    return ()=>clearInterval(id);
  },[cur,motion]);
  const age=sample?.line===cur ? sample.ms : 0;
  const pose=reportPose(cur,age,!motion);
  const frame=pose[0];
  const typed=motion ? Math.min(cur.text.length,Math.floor(age/cues.typeMs)) : cur.text.length;
  const hi=cur.station!=null ? STATIONS[cur.station] : null;
  return <>
    <View style={{width:'100%',aspectRatio:MAP_W/MAP_H,overflow:'hidden'}}>
      {children}
      {P>0 && <>
        <Frame src={PICS.presenter} fw={DOG_W} fh={DOG_H} col={frame%DOG_COLS} row={Math.floor(frame/DOG_COLS)}
          cols={DOG_COLS} rows={DOG_ROWS} scale={presenter.scale} P={P}
          x={presenter.x-DOG_W*presenter.scale/2} y={presenter.y-DOG_H*presenter.scale-pose[1]} />
        {motion && hi && <Wand to={hi} pose={pose} age={age} P={P}/>}
      </>}
    </View>
    <View accessible accessibilityLabel={'Biscuit. '+cur.text} style={[st.caption,{minHeight:66}]}>
      <Text style={st.capName}>BISCUIT</Text>
      {/* Reserve the full line, including word boundaries, throughout the reveal. */}
      <Text style={st.capText}>{cur.text.slice(0,typed)}<Text style={{color:'transparent'}}>{cur.text.slice(typed)}</Text></Text>
    </View>
  </>;
}

function MapLayer({P,clock,focus,hi,tap,motion}: {
  P:number; clock:Clock; focus:number; hi?:Station; tap:(index:number)=>void; motion:boolean;
}) {
  const beat=useBeat(450,motion);
  const stations=useMemo(()=>STATIONS.map(s=>{
    const z=zoneById(s.zone);
    return {s,z,top:oddsAt(z,clock.dayNo,clock.hour)[0]};
  }),[clock.dayNo,clock.hour]);
  const night = clock.hour >= 20 || clock.hour < 4 ? 'rgba(6,10,50,0.42)' : clock.hour >= 17 ? 'rgba(120,40,110,0.18)' : clock.hour < 6 ? 'rgba(80,60,150,0.2)' : null;
  return <>
    <Image accessible={false} fadeDuration={0} source={PICS.map} resizeMode="stretch"
      style={[{position:'absolute',left:0,top:0,width:MAP_W*P,height:MAP_H*P},st.crisp]}/>
    {night && <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:night}]}/>}
    <Text pointerEvents="none" style={[st.inset,{right:(MAP_W-INSET.x1)*P,top:(INSET.y1+2)*P,fontSize:Math.max(9,Math.min(13,7.6*P))}]}>
      AHT URHGAN
    </Text>
    {stations.map(({s,z,top},i)=>{
      const on=hi===s, mine=focus===s.zone, k=on?19:15;
      return <Pressable key={s.key} onPress={()=>tap(i)} accessibilityRole="button" accessibilityLabel={z.name+', '+WX_NAME[top.wx]}
        {...(WEB ? {'aria-pressed':mine} : {accessibilityState:{selected:mine}})}
        hitSlop={4} style={{position:'absolute',left:(s.x-k/2)*P,top:(s.y-k/2)*P,width:k*P,height:k*P}}>
        {on && <View style={[st.ring,{borderWidth:Math.max(1.5,P*1.2),borderRadius:k*P}]}/>}
        {mine && !on && <View style={[st.mine,{borderRadius:k*P}]}/>}
        <WxIcon wx={top.wx} size={k*P} beat={beat+i}/>
      </Pressable>;
    })}
    {hi && <View pointerEvents="none" style={{position:'absolute',left:62*P,width:136*P,bottom:4*P,alignItems:'center'}}>
      <View style={st.tag}>
        <Text style={[st.tagText,{fontSize:Math.max(10,Math.min(15,8.5*P))}]}>{zoneById(hi.zone).name.toUpperCase()}</Text>
      </View>
    </View>}
  </>;
}

export function duration(text:string) {
  return Math.max(cues.minimumMs,text.length*(cues.typeMs+cues.readMs)+cues.restMs);
}

function Broadcast({active,motion,clock,onPick,focus}: {
  active:boolean; motion:boolean; clock:Clock; onPick:(zone:number)=>void; focus:number;
}) {
  const [box,setBox]=useState(0);
  const P=box/MAP_W;
  const [loop,setLoop]=useState(0);
  const [step,setStep]=useState(0);
  const [jump,setJump]=useState<Beat|null>(null);
  const {dayNo}=clock;
  // A new day remounts the segment via its parent key.
  const show=useMemo<Beat[]>(()=>{
    const seed=dayNo*7+loop*13;
    const order=STATIONS.map((_,i)=>i).sort((a,b)=>((a*37+seed)%19)-((b*37+seed)%19)||a-b).slice(0,8);
    return [
      {kind:'intro',text:pick(INTROS,seed)},
      ...order.map((i,n)=>({kind:'station' as const,station:i,text:report(zoneById(STATIONS[i].zone),dayNo,seed+n)})),
      {kind:'outro',text:pick(OUTROS,seed)},
    ];
  },[loop,dayNo]);
  const cur=jump||show[step];
  const hi=cur.station!=null ? STATIONS[cur.station] : undefined;
  const ticker=useMemo(()=>tickerText(dayNo),[dayNo]);
  useEffect(()=>{
    if(!active) return;
    const timer=setTimeout(()=>{
      if(jump){ setJump(null); return; }
      if(step+1===show.length){ setLoop(v=>v+1); setStep(0); }
      else setStep(step+1);
    },duration(cur.text));
    return ()=>clearTimeout(timer);
  },[cur,jump,step,active,show.length,motion]);
  const tap=(i:number)=>{
    const s=STATIONS[i];
    onPick(s.zone);
    setJump({kind:'station',station:i,text:report(zoneById(s.zone),dayNo,Math.floor(Date.now()/1000)%97)});
  };
  return (
    <View style={st.tv}>
      <View style={[st.tvTop,box<360&&{gap:5,paddingHorizontal:5}]}>
        <View style={st.live}><View style={st.liveDot}/><Text style={st.liveText}>LIVE</Text></View>
        <Text style={[st.tvTitle,box<360&&{fontSize:12,letterSpacing:0}]}>VANA'DIEL WEATHER</Text>
        <Text style={[st.tvClock,{color:ELEMENT_COLORS[DAY_ELEMENT[clock.weekday]]}]}>
          {DAYS[clock.weekday]} {String(clock.hour).padStart(2,'0')}:{String(clock.minute).padStart(2,'0')}
        </Text>
      </View>
      <View onLayout={(e:LayoutChangeEvent)=>setBox(e.nativeEvent.layout.width)}>
        <LiveShot cur={cur} motion={motion && P>0} P={P}>
          {P>0 && <MapLayer P={P} clock={clock} focus={focus} hi={hi} tap={tap} motion={motion}/>}
        </LiveShot>
      </View>
      <Ticker text={ticker} height={20} motion={motion}/>
    </View>
  );
}

// --------------------------------------------------------------------------- forecast and hunt
const WEB = Platform.OS === 'web';
const when = (ms: number) => {
  const remaining = ms - Date.now();
  if (remaining <= 0) return 'now';
  if (remaining < 60000) return 'in <1m';
  const m = Math.round(remaining / 60000);
  return m < 60 ? `in ${m}m` : `in ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

type Selection = { zone: number; day?: number };
type Clock = ReturnType<typeof vanaClock>;
const DAY_WIDTH = 104, DAY_GAP = 6;

// Only the icons subscribe to the shared two-frame beat. The controls, forecast
// calculations and hunt results don't need to redraw each time a cloud moves.
const IconBeat = React.createContext(0);
function ForecastIcons({ motion, children }: { motion: boolean; children: React.ReactNode }) {
  const beat = useBeat(600, motion);
  return <IconBeat.Provider value={motion ? beat % 2 : 0}>{children}</IconBeat.Provider>;
}

function PanelIcon({ wx, size, offset = 0 }: { wx: number; size: number; offset?: number }) {
  return <WxIcon wx={wx} size={size} beat={React.useContext(IconBeat) + offset} />;
}

// Settle the new data into place after a manual selection, never on a clock tick.
function Arrival({ change, motion, children }: { change: string; motion: boolean; children: React.ReactNode }) {
  const previous = useRef(change);
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const changed = previous.current !== change;
    previous.current = change;
    if (!motion || !changed) { progress.setValue(1); return; }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: !WEB, isInteraction: false,
    });
    anim.start();
    return () => anim.stop();
  }, [change, motion, progress]);
  return (
    <Animated.View style={motion && {
      opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }),
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }],
    }}>{children}</Animated.View>
  );
}

function Odds({ list }: { list: Chance[] }) {
  return (
    <View style={{ gap: 3 }}>
      {list.map((c) => (
        <View key={c.wx} style={st.oddRow}>
          <PanelIcon wx={c.wx} size={18} />
          <T style={[st.oddText, elementOf(c.wx) >= 0 && { color: ELEMENT_COLORS[elementOf(c.wx)] }]} numberOfLines={1}>{WX_NAME[c.wx]}</T>
          <T style={st.oddPct}>{c.pct}%</T>
        </View>
      ))}
    </View>
  );
}

function Forecast({ selection, setZone, clock: c, motion }: {
  selection: Selection; setZone: (z: number) => void; clock: Clock; motion: boolean;
}) {
  const { zone, day } = selection;
  const z = zoneById(zone);
  const [area, setArea] = useState(z.area);
  const strip = useRef<ScrollViewInstance>(null);
  useEffect(() => setArea(z.area), [selection, z.area]);
  useEffect(() => {
    if (WEB || day == null) return;
    const target = Math.max(0, day - c.dayNo);
    strip.current?.scrollTo({ x: target * (DAY_WIDTH + DAY_GAP), animated: motion });
  }, [day, selection, c.dayNo, motion]);
  const current = useMemo(() => oddsAt(z, c.dayNo, c.hour), [z, c.dayNo, c.hour]);
  // (2026-12-27) the server's weather follows a fixed calendar now, so the next change is known to the minute
  const turn = useMemo(() => {
    const next = nextChange(z), at = vanaClock(next.ms);
    const when = `${String(at.hour).padStart(2, '0')}:${String(at.minute).padStart(2, '0')}`;
    if (next.wx === current[0].wx && current.length === 1) return 'No change in sight.';
    return `${WX_NAME[next.wx]} from ${when}${at.dayNo === c.dayNo ? '' : at.dayNo === c.dayNo + 1 ? ' tomorrow' : ` on ${DAYS[at.dayNo % 8]}`}.`;
  }, [z, c.dayNo, c.hour, c.minute, current]);
  const days = useMemo(() => [0, 1, 2, 3, 4].map(i => {
    const d = c.dayNo + i;
    return { d, o: oddsFor(z, d) };
  }), [c.dayNo, z]);
  return (
    <Win title={`5-day forecast: ${z.name}`}>
      {/* (2026-12-14, Minx: "too narrow and cut off" in the browser) a mouse can't swipe a sideways row, so on the web
          the areas and the days wrap onto more lines instead */}
      <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false} contentContainerStyle={[st.chips, WEB && { flexWrap: 'wrap' }]}>
        {AREAS.map((a) => (
          <Pressable key={a} onPress={() => setArea(a)} style={[st.chip, a === area && st.chipOn]} accessibilityRole="button"
            accessibilityLabel={a} accessibilityState={{selected:a === area}}>
            <Text style={[st.chipText, a === area && st.chipTextOn]}>{a}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[st.chips, { flexWrap: 'wrap', paddingTop: 0 }]}>
        {ZONES.filter((x) => x.area === area).map((x) => (
          <Pressable key={x.id} onPress={() => setZone(x.id)} style={[st.chip, st.chipSmall, x.id === zone && st.chipOn]} accessibilityRole="button"
            accessibilityLabel={x.name} accessibilityState={{selected:x.id === zone}}>
            <Text style={[st.chipText, st.chipTextSmall, x.id === zone && st.chipTextOn]}>{x.name}</Text>
          </Pressable>
        ))}
      </View>
      <Arrival change={`${zone}:${day ?? ''}`} motion={motion}>
        <View style={st.now}>
          <PanelIcon wx={current[0].wx} size={48} />
          <View style={{ flex: 1 }}>
            <T style={st.nowHead}>Right now ({String(c.hour).padStart(2, '0')}:{String(c.minute).padStart(2, '0')})</T>
            <Odds list={current} />
            <T style={st.small}>{turn}</T>
            {(() => { const m = moonOf(c.dayNo); return <T style={st.small}>Moon: {m.name} ({m.pct}%{m.name === 'New Moon' || m.name === 'Full Moon' ? '' : m.waxing ? ', waxing' : ', waning'}). New and Full Moon bite faster when fishing.</T>; })()}
          </View>
        </View>
        <ScrollView ref={strip} horizontal={!WEB} showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: DAY_GAP, paddingTop: 8, ...(WEB ? { flexDirection: 'row', flexWrap: 'wrap' } : {}) }}>
          {days.map(({d, o}, i) => {
            const wd = ((d % 8) + 8) % 8;
            return (
              <View key={d} style={[st.day, day === d && st.huntDay]}>
                {day === d && <T style={st.huntBadge}>Hunt</T>}
                <Text style={[st.dayName, { color: ELEMENT_COLORS[DAY_ELEMENT[wd]] }]}>{i === 0 ? 'Today' : DAYS[wd]}</Text>
                <T style={st.small}>{i === 0 ? DAYS[wd] : when(dayStartMs(d))}</T>
                <View style={{ alignItems: 'center', paddingVertical: 6 }}><PanelIcon wx={o[0].wx} size={36} offset={i} /></View>
                <T style={st.dayTop} numberOfLines={2}>{WX_NAME[o[0].wx]}</T>
                <View style={st.dayOdds}>
                  {o.map((c) => (
                    <View key={c.wx} style={st.dayOdd}>
                      <PanelIcon wx={c.wx} size={16} offset={i} />
                      <Text style={[st.dayPct, elementOf(c.wx) >= 0 && { color: ELEMENT_COLORS[elementOf(c.wx)] }]}>{c.pct}%</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </Arrival>
    </Win>
  );
}

function Hunt({ goZone, clock: c, motion }: { goZone: (z: number, day: number) => void; clock: Clock; motion: boolean }) {
  const [el, setEl] = useState(5);
  const [dbl, setDbl] = useState(false);
  const list = useMemo(() => hunt(el, c.dayNo, 4, dbl).sort((a, b) => b.pct - a.pct || a.day - b.day).slice(0, 8), [el, dbl, c.dayNo]);
  return (
    <Win title="Weather hunt">
      <T style={st.small}>Elementals come out in their weather, and elemental magic gets a boost from it. Pick an element to see where it lasts longest
        in the next 4 Vana'diel days.</T>
      <View style={[st.chips, { flexWrap: 'wrap' }]}>
        {ELEMENTS.map((name, i) => (
          <Pressable key={name} onPress={() => setEl(i)} style={[st.chip, st.chipSmall, i === el && { backgroundColor: ELEMENT_COLORS[i], borderColor: '#000' }]}
            accessibilityRole="button" accessibilityLabel={name} accessibilityState={{selected:i === el}}>
            <Text style={[st.chipText, st.chipTextSmall, i === el && { color: '#10121C' }]}>{name}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setDbl((v) => !v)} style={[st.chip, st.chipSmall, dbl && st.chipOn]} accessibilityRole="switch"
          accessibilityState={{checked:dbl}} accessibilityLabel="Double weather only">
          <Text style={[st.chipText, st.chipTextSmall, dbl && st.chipTextOn]}>Double only</Text>
        </Pressable>
      </View>
      <Arrival change={`${el}:${dbl}`} motion={motion}>
        {list.length ? list.map((h, i) => (
          <Pressable key={`${h.zone.id}-${h.day}-${h.wx}`} onPress={() => goZone(h.zone.id, h.day)}
            style={({pressed}) => [st.huntRow, i > 0 && { borderTopWidth: 1 }, pressed && { backgroundColor: TH.rowPressed }]}
            accessibilityRole="button" accessibilityLabel={`${h.zone.name}, ${WX_NAME[h.wx]} ${h.pct}%, ${h.day === c.dayNo ? 'today' : DAYS[h.day % 8]}`}>
            <PanelIcon wx={h.wx} size={26} offset={i} />
            <View style={{ flex: 1 }}>
              <T style={st.huntZone} numberOfLines={1}>{h.zone.name}</T>
              <T style={st.small}>{WX_NAME[h.wx]}{isDouble(h.wx) ? ' (double)' : ''} · {h.day === c.dayNo ? 'today' : `${DAYS[h.day % 8]}, ${when(dayStartMs(h.day))}`}</T>
            </View>
            <Text style={[st.huntPct, { color: ELEMENT_COLORS[el] }]}>{h.pct}%</Text>
          </Pressable>
        )) : <T style={[st.small, { paddingVertical: 8 }]}>No {dbl ? 'double ' : ''}{ELEMENTS[el].toLowerCase()} weather in the next 4 days. Try another element.</T>}
      </Arrival>
    </Win>
  );
}

function ForecastPanels({ clock, motion, selection, setZone, scroll }: {
  clock: Clock; motion: boolean; selection: Selection; setZone: (z:number, day?:number) => void;
  scroll: React.RefObject<ScrollViewInstance | null>;
}) {
  const fy = useRef(0);
  return (
    <ForecastIcons motion={motion}>
      <View onLayout={(e) => { fy.current = e.nativeEvent.layout.y; }}>
        <Forecast selection={selection} setZone={setZone} clock={clock} motion={motion} />
      </View>
      <Hunt clock={clock} motion={motion} goZone={(z, day) => {
        setZone(z, day);
        scroll.current?.scrollTo({ y: fy.current, animated: motion });
      }} />
    </ForecastIcons>
  );
}

export default function WeatherScreen({ active }: { active: boolean }) {
  const { visible, motion } = useSceneryMotion(active);
  const [clock, setClock] = useState(() => vanaClock());
  useEffect(() => {
    if (!visible) return;
    // Keep the real time current even with reduced motion, and resync on resume.
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const now = Date.now();
      const time = vanaClock(now);
      setClock(time);
      const next = dayStartMs(time.dayNo) + (time.hour * 60 + time.minute + 1) * DAY_MS / 1440;
      timer = setTimeout(update, Math.max(40, next - now + 8));
    };
    update();
    return () => clearTimeout(timer);
  }, [visible]);
  const [selection, select] = useState<Selection>({ zone: 238 });
  const scroll = useRef<ScrollViewInstance>(null);
  const changed = useRef(false);
  useEffect(() => {
    let mounted = true;
    getJSON<number>('wx.zone', 238).then(zone => {
      if (mounted && !changed.current && ZONES.some(x => x.id === zone)) select({ zone });
    });
    return () => { mounted = false; };
  }, []);
  const setZone = (zone: number, day?: number) => {
    changed.current = true;
    select({ zone, day });
    void setJSON('wx.zone', zone);
  };
  return (
    <ScrollView ref={scroll} contentContainerStyle={st.page}>
      <Broadcast active={visible} motion={motion} clock={clock} focus={selection.zone} onPick={setZone}
        key={clock.dayNo} />
      <ForecastPanels clock={clock} motion={motion} selection={selection} setZone={setZone} scroll={scroll} />
      <T style={[st.small, st.foot]}>
        Biscuit reads the weather calendar. As on retail, each area's weather follows a fixed pattern that repeats every 2,160
        Vana'diel days, so this forecast is exact. A percentage is the share of the day a weather takes. One Vana'diel day lasts
        57.6 Earth minutes.
      </T>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { padding: 10, gap: 10, paddingBottom: 24 },
  crisp: Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as any) : {},
  tv: { backgroundColor: '#14121E', borderRadius: 10, borderWidth: 3, borderColor: '#536887', overflow: 'hidden' },
  tvTop: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, minHeight: 28, backgroundColor: '#142643', borderBottomWidth: 1, borderBottomColor: '#B58A4D' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#B01822', paddingHorizontal: 5, borderRadius: 2, height: 16 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveText: { fontFamily: PIXEL_B, fontSize: 11, color: '#FFFFFF', lineHeight: 14 },
  tvTitle: { flex: 1, fontFamily: PIXEL_B, fontSize: 14, color: '#FFE36A', letterSpacing: 0.5 },
  tvClock: { fontFamily: PIXEL, fontSize: 12 },
  inset: { position: 'absolute', fontFamily: PIXEL_B, color: '#F2E3A6', backgroundColor: '#101832', borderRadius: 2, paddingHorizontal: 3, paddingVertical: 1 },
  ring: { position: 'absolute', left: -3, top: -3, right: -3, bottom: -3, borderColor: '#FFE36A', backgroundColor: '#101832' },
  mine: { position: 'absolute', left: -2, top: -2, right: -2, bottom: -2, backgroundColor: 'rgba(255,255,255,0.28)' },
  tag: { maxWidth: '100%', paddingHorizontal: 4, paddingVertical: 1, backgroundColor: '#101832', borderWidth: 1, borderColor: '#FFE36A', borderRadius: 2 },
  tagText: { fontFamily: PIXEL_B, color: '#FFFFFF', textAlign: 'center' },
  caption: { flexDirection: 'row', gap: 6, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#152D52', borderTopWidth: 2, borderTopColor: '#F7D386' },
  capName: { fontFamily: PIXEL_B, fontSize: 14, color: '#FFE36A', lineHeight: 18 },
  capText: { flex: 1, fontFamily: PIXEL, fontSize: 14, color: '#FFFFFF', lineHeight: 18 },
  ticker: { flexDirection: 'row', backgroundColor: '#F3D796' },
  tickerTag: { backgroundColor: '#932D45', paddingHorizontal: 6, justifyContent: 'center' },
  tickerTagText: { fontFamily: PIXEL_B, color: '#FFFFFF' },
  tickerText: { fontFamily: PIXEL_B, color: '#14121E', flexShrink: 0, ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as any) : {}) },
  chips: { flexDirection: 'row', gap: 6, paddingVertical: 6 },
  chip: { borderWidth: 1, borderColor: TH.chipEdge, backgroundColor: TH.chipBg, borderRadius: 14, paddingHorizontal: 11, minHeight: 30, justifyContent: 'center' },
  chipSmall: { paddingHorizontal: 9, minHeight: 28 },
  chipOn: { backgroundColor: TH.chipOn, borderColor: TH.chipOnEdge },
  chipText: { fontFamily: F.semi, fontSize: 14, color: TH.chipText },
  chipTextSmall: { fontSize: 13 },
  chipTextOn: { color: TH.chipOnText },
  now: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingTop: 6 },
  nowHead: { fontFamily: F.bold, fontSize: 14, marginBottom: 3 },
  oddRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  oddText: { flex: 1, fontSize: 13.5 },
  oddPct: { fontFamily: F.bold, fontSize: 13.5 },
  dayTop: { fontFamily: F.semi, fontSize: 13.5, textAlign: 'center' },
  dayOdds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 4 },
  dayOdd: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dayPct: { fontFamily: PIXEL_B, fontSize: 12, color: TH.ink },
  day: { width: DAY_WIDTH, padding: 8, borderRadius: 8, backgroundColor: TH.paneBg, borderWidth: 1, borderColor: TH.line },
  huntDay: { borderColor: TH.accent },
  huntBadge: { fontFamily: PIXEL_B, fontSize: 12, color: TH.accent },
  dayName: { fontFamily: PIXEL_B, fontSize: 13 },
  small: { fontSize: 12.5, color: TH.dim, lineHeight: 17 },
  huntRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopColor: TH.rowLine },
  huntZone: { fontFamily: F.semi, fontSize: 14.5 },
  huntPct: { fontFamily: PIXEL_B, fontSize: 18 },
  foot: { paddingHorizontal: 4 },
});
