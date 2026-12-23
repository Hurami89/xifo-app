// First-person fishing on the 240×126 lake grid. FishScreen owns the automatic game.
// The optional shore angler uses the same line, fish and water effects.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Image, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LAKES, Lake } from './lakes';
import { PX_BIRD0, PX_BIRD1, PX_RIPPLE0, PX_RIPPLE1, PX_RIPPLE2, PX_RIPPLE3, PX_RIPPLE4, PX_RIPPLE5, PX_STAR } from './sprites';
import { DAYS, DAY_COLORS, TimeOfDay, timeOfDay, vanaNow } from './vanatime';
import { MateFigure } from '../ventures/Stage';
import { FRAME } from '../ventures/art';

import { useSceneryMotion } from '../scenery';
import { Rig, Cane, Tide } from './Tide';
import { HOOKS } from './attachments';
import { castPosition, hookPosition, prizePose, sceneryRandom } from './lineMotion';
import { Swimmer, hasSwimmer } from './swimmers';

export type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'fight' | 'caught' | 'lost';
export const SCENE_RATIO = 240 / 126;
// The web renderer scales these pixel sprites again to fit the available width.
// Apply the CSS hint only on web, including the desktop app's embedded browser.
export const FISH_PIXELS: { imageRendering?: 'pixelated' } = Platform.OS === 'web' ? { imageRendering: 'pixelated' } : {};
const GW = 240;                      // the pixel grid
const GH = 126;
const RIPPLES = [PX_RIPPLE0, PX_RIPPLE1, PX_RIPPLE2, PX_RIPPLE3, PX_RIPPLE4, PX_RIPPLE5];
const FALLBACK_LAKE = LAKES[100] || Object.values(LAKES)[0];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

type FxKind = 'ripple' | 'big' | 'far' | 'splash' | 'bigsplash' | 'bubble' | 'drip' | 'burst' | 'snap' | 'cave';
type Drop = { vx: number; vy: number; s: number };
type Fx = { id: number; kind: FxKind; x: number; y: number; born: number; life: number; drops?: Drop[]; land?: number; landed?: boolean };
const LIFE: Record<FxKind, number> = { ripple: 1.0, big: 1.1, far: 0.6, splash: 0.75, bigsplash: 0.95, bubble: 0.55, drip: 0.5, burst: 0.9, snap: 0.35, cave: 2 };

type Sim = {
  t: number; swim:number; bend: number; bendV: number; castT: number; landed: boolean;
  bx: number; by: number; fx: number; fy: number; fvx: number; fvy: number; face: number; surf: number;
  shake: number; reel: number; reelV: number; nibble: number; nextNibble: number; wakeAt: number; thrashAt: number;
  bubbleAt: number; dripAt: number; leapT: number; lx: number; ly: number; burst: boolean; snapT: number; homeT: number;
  lost: 'snap' | 'home' | null; farAt: number; caveAt: number; fx_: Fx[]; fxId: number;
};

/** One square on the pixel grid. */
const Px = ({ x, y, s = 1, c, o = 1, P }: { x: number; y: number; s?: number; c: string; o?: number; P: number }) => (
  <View style={{ position: 'absolute', left: Math.round(x) * P, top: Math.round(y) * P, width: s * P, height: s * P, backgroundColor: c, opacity: o }} />
);
/** A sprite drawn w x h grid pixels (times k), its top-left on the grid. */
const Spr = ({ src, x, y, w, h, P, flip = false, o = 1, k = 1 }: { src: any; x: number; y: number; w: number; h: number; P: number; flip?: boolean; o?: number; k?: number }) => (
  <Image accessible={false} fadeDuration={0} resizeMode="stretch" source={src} style={{ ...FISH_PIXELS, position: 'absolute', left: Math.round(x) * P, top: Math.round(y) * P, width: Math.round(w * k) * P, height: Math.round(h * k) * P, opacity: o,
    transform: flip ? [{ scaleX: -1 }] : undefined }} />
);

const TINT: Record<TimeOfDay, [string, string, string] | null> = {
  dawn: ['rgba(110,60,150,0.34)', 'rgba(255,150,90,0.28)', 'rgba(40,40,90,0.24)'],
  day: null,
  dusk: ['rgba(90,30,110,0.40)', 'rgba(255,110,60,0.32)', 'rgba(40,20,60,0.36)'],
  night: ['rgba(4,8,34,0.76)', 'rgba(10,20,64,0.58)', 'rgba(2,6,26,0.66)'],
};

export type Fisher = { race: number; face: number; job: number };
const ANGLER = { x: 30, feet: GH - 7 };            // where the character stands (its feet), on the near shore at the left

export type SceneProps = {
  active?: boolean; hideTag?: boolean; pool?:readonly (readonly [number,number])[];
  phase: Phase; arrow: 'L' | 'R' | null; hitTick: number; missTick?: number; stamina?: number; catchName?: string; catchSize?: number;
  isItem?: boolean; critical?: boolean; large?: boolean; hour?: number; zoneId?: number | null; fishId?: number | null; fisher?: Fisher | null;
};
export default function Scene(props:SceneProps) {
  return <LakeScene key={props.zoneId ?? 100} {...props}/>;
}
function LakeScene({ pool, phase, arrow, hitTick, missTick=0, stamina=100, catchName, catchSize, isItem, critical, large, hour, zoneId, fishId, fisher, active=true, hideTag=false }: SceneProps) {
  const {visible,motion} = useSceneryMotion(active);
  const rnd = useMemo(()=>sceneryRandom((zoneId??100)*19073+827),[zoneId]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const [clock, setClock] = useState(() => vanaNow());
  const lake: Lake = (zoneId != null && LAKES[zoneId]) || FALLBACK_LAKE;
  const P = box.w / GW;
  const hz = Math.round(GH * lake.hz);
  const cave = lake.kind === 'cave';
  const tod: TimeOfDay = cave ? 'day' : lake.kind === 'night' ? 'night' : timeOfDay(hour ?? clock.hour);
  const night = tod === 'night';
  const remembered=useRef({id:4401,large:false,item:false});
  const id = fishId ?? (phase==='lost'?remembered.current.id:4401);
  const escaped = phase==='lost' && fishId==null;
  const big=escaped ? remembered.current.large : !!large;
  const item = !hasSwimmer(id) && (escaped ? remembered.current.item : !!isItem);
  const residents=useMemo(()=>pool?.map(row=>row[0]).filter(hasSwimmer)??[],[pool]);
  const ready=box.w>0;
  useLayoutEffect(()=>{
    if(phase==='cast')remembered.current={id:4401,large:false,item:false};
    if((phase==='fight'||phase==='caught')&&fishId!=null)remembered.current={id:fishId,large:!!large,item:!!isItem};
  },[phase,fishId,large,isItem]);
  const resumed = useRef(false);
  const prev = useRef<Phase>('idle');
  const live = useRef({ phase, arrow, stamina, hz, cave, item, big, id });
  live.current = { phase, arrow, stamina, hz, cave, item, big, id };
  const state = useRef<Sim|null>(null);
  if (!state.current) state.current={
    t: 0, swim:0, bend: 0.04, bendV: 0, castT: 1, landed: true, bx: 103, by: hz+24, fx: 103, fy: hz+24, fvx: 0, fvy: 0, face: -1, surf: 0,
    shake: 0, reel: 0, reelV: 0, nibble: 0, nextNibble: 0, wakeAt: 0, thrashAt: 0, bubbleAt: 0, dripAt: 0,
    leapT: 0, lx: 0, ly: 0, burst: false, snapT: 1, homeT: 1, lost: null, farAt: rnd(3, 7), caveAt: rnd(1, 3), fx_: [], fxId: 0,
  };
  const sim = state.current;

  const add = useCallback((kind: FxKind, x: number, y: number, extra?: Partial<Fx>) => {
    const f: Fx = { id: ++sim.fxId, kind, x, y, born: sim.t, life: LIFE[kind], ...extra };
    if (kind === 'splash' || kind === 'bigsplash') {
      const n = kind === 'bigsplash' ? 12 : 8;
      const k = kind === 'bigsplash' ? 1.35 : 1;
      f.drops = Array.from({ length: n }, (_, i) => ({ vx: ((i / (n - 1)) * 2 - 1) * 22 * k + rnd(-4, 4), vy: -rnd(28, 52) * k, s: rnd(0,1) < 0.3 ? 2 : 1 }));
    }
    if (kind === 'burst') f.drops = Array.from({ length: 8 }, (_, i) => ({ vx: Math.cos((i / 8) * Math.PI * 2) * 40, vy: Math.sin((i / 8) * Math.PI * 2) * 26, s: 1 }));
    sim.fx_ = [...sim.fx_.slice(-40), f];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if(!visible || !ready) return;
    setClock(vanaNow());
    const t=setInterval(()=>setClock(vanaNow()),hour==null?2400:60000);
    return ()=>clearInterval(t);
  },[visible,ready,hour]);

  // ---- the rod (grid units): from the angler's hands up and out over the water (without an angler: from the
  // bottom-right corner, as if you held it), bent by the load
  const butt = fisher ? { x: ANGLER.x + 7, y: ANGLER.feet - 17 } : { x: GW + 6, y: GH + 10 };
  const tip0 = fisher ? { x: GW * 0.47, y: GH * 0.17 } : { x: GW * 0.84, y: GH * 0.2 };
  const rodLen = Math.hypot(tip0.x - butt.x, tip0.y - butt.y);
  const a0 = Math.atan2(tip0.y - butt.y, tip0.x - butt.x);
  const castWhip = (c: number) => (c < 0.3 ? 0.27 * Math.sin((c / 0.3) * Math.PI / 2) : c < 0.5 ? lerp(0.27, -0.3, (c - 0.3) / 0.2) : -0.3 * (1 - (c - 0.5) / 0.5) ** 2);
  const rodPath = (step: number) => {
    const whip = sim.castT < 1 ? castWhip(sim.castT) : 0;
    const sway = motion ? 0.012 * Math.sin(sim.t * 1.3) : 0;
    const pts: { x: number; y: number; u: number }[] = [];
    let x = butt.x;
    let y = butt.y;
    const n = step === 1 ? 23 : Math.ceil(rodLen / step);
    pts.push({x,y,u:0});
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = a0 + whip + sway - sim.bend * 1.0 * u ** 1.7;
      x += Math.cos(a) * rodLen / n;
      y += Math.sin(a) * rodLen / n;
      pts.push({ x, y, u });
    }
    return pts;
  };
  const rodTip = () => { const p = rodPath(6); return p[p.length - 1]; };

  // ---- phase changes
  // Only phase changes start an animation. Layout changes do not replay a splash.
  useLayoutEffect(() => {
    if (!ready) return;
    const from = prev.current;
    if (from===phase) return;
    prev.current = phase;
    if (phase === 'cast') {
      sim.bx = Math.round(GW * (fisher ? rnd(0.5, 0.82) : rnd(0.26, 0.58)));
      sim.by = Math.round(hz + (GH - hz) * rnd(0.3, 0.55));
      sim.castT = 0; sim.landed = false; sim.fx_=[]; sim.nibble=0; sim.reelV=10;
      sim.leapT = 0; sim.snapT = 1; sim.homeT = 1; sim.lost = null; sim.surf = 0;
      sim.nextNibble = sim.t + rnd(1.4, 2.6);
    }
    if (phase==='fight' || phase==='bite' || phase==='caught'){sim.castT=1;sim.landed=true;}
    if (phase === 'bite') {
      sim.fx=sim.bx; sim.fy=sim.by;
      sim.bendV += critical ? 9 : 6;
      sim.shake = critical ? 1.65 : large ? 1.35 : .9;
      add('big', sim.bx, sim.by + 1);
      add('splash', sim.bx, sim.by);
      if (critical) add('snap', sim.bx, sim.by - 12);
    }
    if (phase === 'fight') {
      sim.fx = sim.bx; sim.fy = sim.by + 3; sim.fvx = 0; sim.fvy = 0; sim.face = -1;
      sim.thrashAt = sim.t + 1.5;
      add('ripple', sim.bx, sim.by);
    }
    if (phase === 'caught') {
      sim.leapT = 0; sim.burst = false;
      sim.lx = from === 'fight' ? sim.fx : sim.bx;
      sim.ly = from === 'fight' ? sim.fy : sim.by;
      sim.shake = 1.6; sim.reelV = 18;
      add('bigsplash', sim.lx, sim.ly);
      add('big', sim.lx, sim.ly + 1);
    }
    if (phase === 'lost') {
      if (from === 'fight' || from === 'bite') {
        sim.lost = 'snap'; sim.snapT = 0; sim.bendV -= 4; sim.shake = 1.4;
        add('snap', sim.fx || sim.bx, (sim.fy || sim.by) - 4);
        add('splash', sim.fx || sim.bx, sim.fy || sim.by);
      } else {
        sim.lost = 'home'; sim.homeT = 0; sim.reelV = 14;
        add('ripple', sim.bx, sim.by);
      }
    }
    if (phase === 'idle') { sim.surf=0; sim.castT=1;sim.landed=true;sim.lost=null;sim.fx_=[];sim.shake=0; }
    if (visible) setFrame(v=>v+1);
  }, [phase, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Background time and reduced motion settle each pose without a running animation clock.
  useLayoutEffect(()=>{
    const skip=resumed.current;
    resumed.current=!visible;
    if(motion&&ready&&!skip)return;
    sim.fx_=[]; sim.shake=0; sim.bendV=0; sim.surf=0;sim.nibble=0;
    sim.bend=phase==='fight'?.62:phase==='bite'?.4:.06;
    sim.castT=1;sim.landed=true;sim.reelV=0;sim.burst=true;
    sim.snapT=sim.homeT=1;sim.leapT=1.5;
    if(visible&&ready)setFrame(v=>v+1);
  },[sim,phase,motion,visible,ready]);

  useEffect(() => {                                   // a good tug
    if (!motion || !hitTick || live.current.phase !== 'fight') return;
    sim.surf = 1; sim.shake = Math.max(sim.shake, 1.6); sim.bendV -= 5; sim.reelV = 16;
    add('splash', sim.fx, sim.fy);
    add('ripple', sim.fx, sim.fy + 1);
  }, [hitTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {                                   // a wrong tug: the fish runs
    if (!motion || !missTick || live.current.phase !== 'fight') return;
    sim.fvx += sim.face * 140; sim.bendV += 6; sim.reelV = -10;
    add('far', sim.fx, sim.fy + 1);
  }, [missTick]); // eslint-disable-line react-hooks/exhaustive-deps

  function leapPos() {
    return prizePose(sim.leapT,{x:sim.lx,y:sim.ly},live.current.item,live.current.big,!!fisher,!motion,
      !live.current.item && sim.face===1,HOOKS[live.current.id]);
  }
  function homePos() {
    const u = sim.homeT;
    const tp = rodTip();
    return { x: lerp(sim.bx, tp.x, u * u), y: lerp(sim.by, tp.y + 8, u * u * u) - Math.abs(Math.sin(u * Math.PI * 3)) * 6 * (1 - u) };
  }

  // ---- the loop: 30 steps a second while something happens, 12 while resting
  useEffect(() => {
    if (!ready || !motion) return;
    let raf = 0;
    let last = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const L = live.current;
      const busy = (L.phase !== 'idle' && L.phase !== 'wait') || Math.abs(sim.bendV) > .14 || sim.castT < 1 || sim.fx_.some(f=>f.drops);
      if (last && now - last < (busy ? 1000 / 30 : 1000 / 12) - 2) return;
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0.033;
      last = now;
      sim.t += dt;
      sim.swim+=dt*(1.35+Math.min(1.8,Math.abs(sim.fvx)*.015)+.6*sim.surf);
      const t = sim.t;
      const ph = L.phase;
      let target = 0.04;
      if (ph === 'wait') target = 0.06 + sim.nibble * 0.12;
      if (ph === 'bite') target = 0.42 + 0.08 * Math.sin(t * 26);
      if (ph === 'fight') target = 0.24 + 0.42 * (L.stamina / 100) + (L.arrow ? 0.2 : 0) + 0.04 * Math.sin(t * 38);
      if (ph === 'caught') target = 0.3 * (1 - clamp(sim.leapT - 0.6, 0, 1)) + 0.12;
      sim.bendV += (target - sim.bend) * 140 * dt - sim.bendV * 9 * dt;
      sim.bend = clamp(sim.bend + sim.bendV * dt, -0.05, 1.2);
      sim.shake *= Math.exp(-dt * 9);
      sim.surf *= Math.exp(-dt * 3.5);
      sim.nibble *= Math.exp(-dt * 7);
      sim.reelV += ((ph === 'fight' ? 3 : 0) - sim.reelV) * dt * 2.5;
      sim.reel += sim.reelV * dt;
      if (sim.castT < 1) {
        sim.castT = Math.min(1, sim.castT + dt / 0.8);
        if (sim.castT >= 1 && !sim.landed) { sim.landed = true; add('splash', sim.bx, sim.by); add('big', sim.bx, sim.by + 1); }
      }
      if (ph === 'wait' && sim.landed && t > sim.nextNibble) { sim.nibble = 1; sim.nextNibble = t + rnd(1.2, 3.4); add('far', sim.bx, sim.by + 2); }
      if (ph === 'bite' && t > sim.bubbleAt) { sim.bubbleAt = t + 0.1; add('bubble', sim.bx + rnd(-5, 5), sim.by + rnd(0, 3)); }
      if (ph === 'fight') {
        const tired = 1 - L.stamina / 100;
        const tx = clamp(sim.bx + (L.arrow ? (L.arrow === 'L' ? -1 : 1) * GW * 0.24 : GW * 0.07 * Math.sin(t * 0.8)), GW * 0.3, GW * 0.9);
        const ty = clamp(sim.by + tired * (GH * 0.9 - sim.by) * 0.55 + 3 * Math.sin(t * 1.9), L.hz + 8, GH * 0.9);
        const k = L.arrow ? 16 : 5;
        const c = 2 * Math.sqrt(k) * 0.75;
        sim.fvx += ((tx - sim.fx) * k - sim.fvx * c) * dt;
        sim.fvy += ((ty - sim.fy) * k - sim.fvy * c) * dt;
        sim.fvx = clamp(sim.fvx, -240, 240);
        sim.fx = clamp(sim.fx + sim.fvx * dt, 29, GW - 29);
        sim.fy += sim.fvy * dt;
        if (sim.fvx < -8) sim.face = -1;
        if (sim.fvx > 8) sim.face = 1;
        if (Math.abs(sim.fvx) > 30 && t > sim.wakeAt) { sim.wakeAt = t + 0.16; add('far', sim.fx - sim.face * 14, sim.fy + 2); }
        if (tired > 0.62 && t > sim.thrashAt) { sim.thrashAt = t + rnd(0.8, 1.5); sim.surf = 0.9; add('splash', sim.fx, sim.fy); sim.bendV += 3; }
      }
      if (ph === 'caught') {
        sim.leapT += dt / 0.92;
        if (sim.leapT < 0.85 && t > sim.dripAt) { sim.dripAt = t + 0.06; const p = leapPos(); add('drip', p.x, p.y + 4); }
        if (sim.leapT >= 1 && !sim.burst) { sim.burst = true; const p = leapPos(); add('burst', p.x, p.y); }
      }
      if (ph === 'lost' && sim.lost === 'snap') { sim.snapT = Math.min(1, sim.snapT + dt / 1.1); sim.fy -= dt * 14; sim.fx += sim.face * dt * 30; }
      if (ph === 'lost' && sim.lost === 'home') {
        const was = sim.homeT;
        sim.homeT = Math.min(1, sim.homeT + dt / 0.75);
        if (was < 0.33 && sim.homeT >= 0.33) { const p = homePos(); add('far', p.x, p.y + 2); }
        if (was < 0.6 && sim.homeT >= 0.6) { const p = homePos(); add('far', p.x, p.y + 2); }
      }
      if (ph !== 'fight' && ph !== 'caught' && t > sim.farAt) {
        sim.farAt = t + rnd(7, 15);
        add('far', rnd(0.08, 0.92) * GW, L.hz + (GH - L.hz) * rnd(0.06, 0.28));
      }
      if (L.cave && t > sim.caveAt) {                     // a drip from the ceiling
        sim.caveAt = t + rnd(1.5, 4);
        add('cave', rnd(0.05, 0.75) * GW, rnd(4, 14), { land: L.hz + rnd(2, (GH - L.hz) * 0.5) });
      }
      for (const f of sim.fx_) {
        if (f.kind === 'cave' && !f.landed) {
          const y = f.y + 0.5 * 160 * (t - f.born) ** 2;
          if (y >= f.land!) { f.landed = true; f.life = 0; add('far', f.x, f.land!); }
        }
      }
      sim.fx_ = sim.fx_.filter((f) => t - f.born < f.life);
      setFrame((n) => (n + 1) & 0xffff);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready,motion]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the place, fixed per zone
  const amb = useMemo(() => {
    const rnd=sceneryRandom((zoneId??100)*127);
    return ({
    glints: Array.from({ length: 12 }, () => { const k = rnd(0,1); return { x: rnd(0, GW), y: Math.round(hz + 3 + k * k * (GH - hz - 6)), w: Math.round(2 + rnd(0, 6) * (0.5 + k)), ph: rnd(0, 6), sp: rnd(0.6, 1.4) }; }),
    stars: Array.from({ length: 26 }, () => ({ x: Math.round(rnd(0, GW)), y: Math.round(rnd(0, hz * 0.8)), ph: rnd(0, 6) })),
    flies: Array.from({ length: 8 }, () => ({ x: rnd(4, GW * 0.6), y: rnd(hz + 6, GH - 6), ph: rnd(0, 6), r: rnd(4, 12) })),
    bird: { y: Math.round(rnd(0.15, 0.55) * hz), at: rnd(2, 8) },
  });}, [zoneId, hz]); // eslint-disable-line react-hooks/exhaustive-deps

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  // Keep effect ages monotonic on the render that pauses the clock.
  const t = sim.t;
  const out: React.ReactNode[] = [];
  let cane: React.ReactNode = null;
  let n = 0;
  const key = () => 'k' + n++;

  if (P > 0) {
    out.push(<Tide key="surface" zone={zoneId??100} hz={hz} tod={tod} cave={cave} frame={Math.floor(t*6)%16} P={P}/>);
    // ambient
    for (const g of amb.glints) {
      const v = Math.sin(t * g.sp + g.ph);
      if (v > 0.55) out.push(<View key={key()} style={{ position: 'absolute', left: Math.round(g.x + (Math.round(t * 2 * g.sp) % 6)) * P, top: g.y * P, width: g.w * P, height: P,
        backgroundColor: night ? '#C8D6FF' : cave ? '#9ED8E8' : '#FFF8E0', opacity: night || cave ? 0.45 : 0.75 }} />);
    }
    if (night && !cave) {
      for (const s of amb.stars) if (Math.sin(t * 2.2 + s.ph) > -0.3) out.push(<Px key={key()} x={s.x} y={s.y} c="#FFFFFF" o={Math.sin(t * 2.2 + s.ph) > 0.7 ? 1 : 0.55} P={P} />);
      for (const f of amb.flies) {
        if (Math.sin(t * 3 + f.ph) > 0) {
          const x = f.x + Math.sin(t * 0.7 + f.ph) * f.r;
          const y = f.y + Math.cos(t * 0.9 + f.ph) * f.r * 0.4;
          out.push(<Px key={key()} x={x - 1} y={y - 1} s={3} c="#E6FF8A" o={0.25} P={P} />);
          out.push(<Px key={key()} x={x} y={y} c="#F4FFB0" P={P} />);
        }
      }
    }
    if (motion && !night && !cave && tod !== 'dusk') {
      const cyc = (t + amb.bird.at) % 18;
      if (cyc < 9) {
        const bx = -10 + (cyc / 9) * (GW + 20);
        const fr = Math.floor(t * 4) % 2 ? PX_BIRD1 : PX_BIRD0;
        [[0, 0], [7, 3], [-6, 4]].forEach(([dx, dy]) => out.push(<Spr key={key()} src={fr.img} x={bx + dx} y={amb.bird.y + dy + Math.round(Math.sin(t * 2))} w={fr.w} h={fr.h} P={P} />));
      }
    }

    // A slow pass from the selected spot's own species. This is scenery, independent
    // of the bait, the next roll and the fish currently on the hook.
    if(residents.length && (phase==='idle'||phase==='cast'||phase==='wait')){
      const pass=t/13+.32, lap=Math.floor(pass), u=pass-lap, flip=lap%2===0;
      const resident=residents[lap%residents.length];
      // Pass above the cast target so the bobber doesn't cover the fins.
      const x=lerp(-22,GW+22,flip?u:1-u), y=hz+Math.max(10,(GH-hz)*.16)+1.4*Math.sin(t*1.17);
      const a=.66+.07*Math.sin(t*1.5);
      out.push(<Swimmer key="distant" fishId={resident} x={x} y={y} w={36} h={18} P={P}
        flip={flip} cycle={motion?t*.98:0} opacity={a} angle={motion?3*Math.cos(t*1.17):0}/>);
    }

    // Momentum advances the tail cycle continuously. The fish only changes direction
    // on a real turn. Surface flashes follow the player's successful pulls.
    const tired = 1-clamp(stamina,0,100)/100;
    const fw=(item?25:big?44:35)*(1+.20*tired), fh=fw*.5;
    const swimCycle=item||!motion?0:sim.swim;
    const pitch=item||!motion?0:Math.round(sim.face*(-sim.surf*18+3*Math.sin(6*t)));
    if (phase === 'fight' || (phase === 'lost' && sim.lost==='snap' && sim.snapT<1)) {
      const fade=phase==='lost'?1-sim.snapT:1;
      const speed=Math.min(1,Math.abs(sim.fvx)/100);
      const depth=clamp(sim.surf,0,1);
      const prop={fishId:id,w:fw,h:fh,x:sim.fx,flip:sim.face===1,P,cycle:swimCycle};
      out.push(<Swimmer key="under" {...prop} y={sim.fy+1.5} angle={pitch} opacity={fade*(.46+.18*tired)*(1-depth*.46)} shadow/>);
      if(!item&&motion&&speed>.19&&phase==='fight'){
        out.push(<Rig key="wake" frame={45+Math.floor(9*t)%3} x={sim.fx-sim.face*fw*.28} y={sim.fy+1} P={P} opacity={.4+speed*.55} k={fw/34}/>);
      }
      if (fade>0) {
        out.push(<Swimmer key="surface-fish" {...prop} y={sim.fy-depth*5} opacity={fade*Math.min(1,item?.35+.4*tired+.45*depth:.72+.15*tired+.36*depth)}
          angle={pitch}/>);
        if(critical&&phase==='fight')out.push(<Rig key="keen" frame={35+Math.floor(t*10)%8} x={sim.fx+Math.sin(t*4)*8} y={sim.fy-fh*.8} k={.62} P={P}/>);
      }
    }

    // effects
    for (const f of motion ? sim.fx_ : []) {
      const age = t - f.born;
      const u = age / f.life;
      if (f.kind === 'ripple' || f.kind === 'big' || f.kind === 'far') {
        const frames = f.kind === 'far' ? 3 : f.kind === 'big' ? 6 : 5;
        const r = RIPPLES[Math.min(frames - 1, Math.floor(u * frames))];
        out.push(<Spr key={key()} src={r.img} x={f.x - Math.floor(r.w / 2)} y={f.y - Math.floor(r.h / 2)} w={r.w} h={r.h} P={P} o={0.9} />);
        if (f.kind === 'big' && u > 0.25) {
          const r2 = RIPPLES[Math.min(4, Math.floor(((u - 0.25) / 0.75) * 5))];
          out.push(<Spr key={key()} src={r2.img} x={f.x - Math.floor(r2.w / 2)} y={f.y - Math.floor(r2.h / 2)} w={r2.w} h={r2.h} P={P} o={0.7} />);
        }
      } else if (f.kind === 'splash' || f.kind === 'bigsplash') {
        const k=f.kind==='bigsplash'?1.25:.81;
        out.push(<Rig key={'spray'+f.id} frame={8+Math.min(15,Math.floor(u*16))} x={f.x} y={f.y-6*k} P={P} k={k}/>);
        for (const d of f.drops!) {
          const y = f.y + d.vy * age + 0.5 * 160 * age * age;
          if (y > f.y + 2) continue;
          out.push(<Px key={key()} x={f.x + d.vx * age} y={y} s={d.s} c="#F2FAFF" P={P} />);
        }
      } else if (f.kind === 'bubble') {
        out.push(<Px key={key()} x={f.x + Math.sin(age * 12)} y={f.y - age * 14} c="#E4F4FF" o={1 - u} P={P} />);
      } else if (f.kind === 'drip' || f.kind === 'cave') {
        out.push(<Px key={key()} x={f.x} y={f.y + 0.5 * 160 * age * age} c={f.kind === 'cave' ? '#BFE4F4' : '#DFF0FF'} P={P} />);
      } else if (f.kind === 'burst') {
        f.drops!.forEach((d,i)=>out.push(<Rig key={'spark'+f.id+'-'+i} frame={35+(Math.floor(7*u)+i)%8} x={f.x+d.vx*easeOut(u)}
          y={f.y+d.vy*easeOut(u)+u*u*7} P={P} k={i%2?.53:.86} opacity={clamp((1-u)*3,0,1)}/>));
      } else if (f.kind === 'snap') {
        out.push(<Spr key={key()} src={PX_STAR.img} x={f.x - 5} y={f.y - 5} w={5} h={5} k={2} P={P} o={1 - u * 0.6} />);
      }
    }

    // the line and the bobber
    const rod = rodPath(1);
    const tip = rod[rod.length - 1];
    let end: { x: number; y: number } | null = null;
    let slack = 0.55;
    let lineO = 0.85;
    if (sim.castT < 1 && phase !== 'idle') {
      end=castPosition(sim.castT,tip,{x:sim.bx,y:sim.by});
      slack=.12+.26*sim.castT;
    } else if (phase === 'wait') {
      end = { x: sim.bx, y: sim.by + Math.round(Math.sin(t * 3.4)) * 0.6 + sim.nibble * 3 };
    } else if (phase === 'bite') {
      end = { x: sim.bx + Math.round(Math.sin(t * 31)), y: sim.by + 3 + Math.round(Math.sin(t * 22)) };
      slack = 0.05; lineO = 0.95;
    } else if (phase === 'fight') {
      const centre={x:sim.fx,y:sim.fy-sim.surf*5};
      end = item ? centre : hookPosition(centre,fw,fh,swimCycle,pitch,sim.face===1,HOOKS[id]);
      slack = 0; lineO = 1;
    } else if (phase === 'caught') {
      const p = leapPos();
      end = p.anchor;
      slack = 0.02; lineO = 0.95;
    } else if (phase === 'lost' && sim.lost === 'snap') {
      end = { x: tip.x - 8 - sim.snapT * 14 + Math.sin(t * 5) * 2, y: tip.y + GH * 0.28 * Math.min(1, sim.snapT * 2.2) };
      slack = 0.35; lineO = 0.8 - sim.snapT * 0.4;
    } else if (phase === 'lost' && sim.lost === 'home') {
      end = homePos(); slack = 0.3;
    }
    if(phase==='idle'){end={x:tip.x-6+Math.sin(t*1.2)*3,y:tip.y+23+Math.cos(t*1.8)};slack=.12;}
    if(phase==='cast'&&!end)end={x:sim.bx,y:sim.by};
    if (end) {
      const dx = end.x - tip.x;
      const dy = end.y - tip.y;
      const len = Math.hypot(dx, dy) || 1;
      const hum = phase === 'fight' ? (Math.floor(t * 30) % 2 ? 1 : -1) * 0.7 : 0;
      const c = { x: (tip.x + end.x) / 2 + (-dy / len) * hum, y: (tip.y + end.y) / 2 + slack * len * 0.22 + (dx / len) * hum };
      // stepped pixels, merged into runs (a shallow line is a few wide bars, a steep one a few tall ones)
      const N = Math.min(200, Math.ceil(len * 1.2));
      const col = night ? '#C8D4F0' : '#F4F8FF';
      let run: { x: number; y: number; w: number; h: number } | null = null;
      let lineKey=0;
      const flush = () => { if (run) out.push(<View key={'line'+lineKey++} style={{ position: 'absolute', left: run.x * P, top: run.y * P, width: run.w * P, height: run.h * P, backgroundColor: col, opacity: lineO }} />); };
      let lx = -99;
      let ly = -99;
      for (let i = 0; i <= N; i++) {
        const v = i / N;
        const x = Math.round((1 - v) * (1 - v) * tip.x + 2 * (1 - v) * v * c.x + v * v * end.x);
        const y = Math.round((1 - v) * (1 - v) * tip.y + 2 * (1 - v) * v * c.y + v * v * end.y);
        if (x === lx && y === ly) continue;
        lx = x; ly = y;
        if (run && run.h === 1 && y === run.y && (x === run.x + run.w || x === run.x - 1)) { if (x < run.x) run.x = x; run.w++; continue; }
        if (run && run.w === 1 && x === run.x && (y === run.y + run.h || y === run.y - 1)) { if (y < run.y) run.y = y; run.h++; continue; }
        flush();
        run = { x, y, w: 1, h: 1 };
      }
      flush();
    }
    const showBob = phase==='idle'||phase==='cast'||phase==='wait'||phase==='bite'||(phase==='lost'&&sim.lost==='home');
    if(showBob&&end){
      const floating=phase==='wait'&&sim.landed;
      const submerge=phase==='bite'?6:floating?4:0;
      const k=.84, top=end.y-(6-submerge)*k;
      out.push(<View key="float" style={{position:"absolute",left:(end.x-6)*P, top:(top-7)*P,width:12*P,height:(14-submerge)*P,overflow:"hidden"}}>
        <Rig frame={24+Math.floor(t*3)%8} x={6} y={7} P={P} k={k}/>
      </View>);
      if(floating){
        const cell=RIPPLES[1+Math.floor(t*3)%3];
        out.push(<Spr key="float-ring" src={cell.img} x={end.x-cell.w/2} y={end.y-cell.h/2} w={cell.w} h={cell.h} o={.64} P={P}/>);
      }
    }
    if(phase==='caught'){
      const p=leapPos();
      out.push(<Swimmer key="prize" fishId={id} x={p.x} y={p.y} w={p.w} h={p.h} cycle={p.cycle} P={P} angle={p.angle} flip={!item&&sim.face===1}/>);
      if(motion&&sim.leapT>1.2)out.push(<Rig key="sheen" frame={35+Math.floor(t*7)%8} x={p.x+11} y={p.y-p.h*.64} P={P} k={.7}/>);
    }
    cane = <Cane rod={rod} P={P} reel={sim.reel}/>;
    if(phase==='bite') out.push(<Rig key="bite" frame={critical||big?44:43} x={sim.bx} y={sim.by-17-Math.round(Math.sin(t*16)*1.6)} P={P}/>);
  }

  const sx = Math.round(sim.shake * Math.sin(t * 29)) * P;
  const sy = Math.round(sim.shake * Math.cos(t * 23)) * P;
  const fgShift = lake.sway ? Math.round(Math.sin(t * 1.6)) * P : 0;
  const showTag = !hideTag && phase === 'caught' && !!catchName && sim.leapT > 0.75;
  const tint = TINT[tod];
  // the angler's pose: swing on the cast, reel (the swing frames) in a fight, cheer a catch, flinch at a lost one
  let pose: number = Math.floor(t * 1.6) % 2 ? FRAME.idle1 : FRAME.idle0;
  if (phase === 'cast') pose = sim.castT < 0.4 ? FRAME.atk0 : FRAME.atk1;
  else if (phase === 'bite') pose = FRAME.atk0;
  else if (phase === 'fight') pose = Math.floor(t * (arrow ? 6 : 3)) % 2 ? FRAME.atk0 : FRAME.atk1;
  else if (phase === 'caught') pose = sim.leapT > 0.6 ? FRAME.win : FRAME.atk0;
  else if (phase === 'lost') pose = FRAME.hurt;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#0A1020' }]} onLayout={onLayout} pointerEvents="none">
      {P > 0 && (
        <View style={[StyleSheet.absoluteFill, { transform: [{ translateX: sx }, { translateY: sy }] }]}>
          <Image source={lake.img} fadeDuration={0} resizeMode="stretch" style={{ ...FISH_PIXELS, position: 'absolute', left: -P, top: -P, width: (GW+2) * P, height: (GH+2) * P }} />
          {tint && lake.kind !== 'night' && <LinearGradient pointerEvents="none" colors={tint} locations={[0, (hz / GH) * 0.98, 1]} style={StyleSheet.absoluteFill} />}
          {out}
          <Image source={lake.fg} fadeDuration={0} resizeMode="stretch" style={{ ...FISH_PIXELS, position: 'absolute', left: fgShift-P, top: 0, width: (GW+2) * P, height: GH * P, opacity: night ? 0.85 : 1 }} />
          {cane}
          {fisher ? (
            <View style={[StyleSheet.absoluteFill, night ? { opacity: 0.82 } : null]}>
              <View style={{ position: 'absolute', left: (ANGLER.x - 13) * P, top: (ANGLER.feet - 2) * P, width: 26 * P, height: 4 * P,
                borderRadius: 13 * P, backgroundColor: 'rgba(0,0,0,0.28)' }} />
              <MateFigure race={fisher.race} face={fisher.face} job={fisher.job} frame={pose} x={ANGLER.x} y={ANGLER.feet} P={P} />
            </View>
          ) : null}
        </View>
      )}
      {P > 0 && (
        <View style={st.clock}>
          <View style={[st.dayDot, { backgroundColor: DAY_COLORS[clock.day] }]} />
          <Text style={st.clockText}>{DAYS[clock.day]} {String(hour ?? clock.hour).padStart(2, '0')}:{String(hour != null ? 0 : clock.minute).padStart(2, '0')}</Text>
        </View>
      )}
      {showTag ? (
        <View style={st.tagWrap}>
          <View style={st.tag}>
            <Text style={st.tagText}>Obtained: <Text style={st.tagName}>{catchName}</Text></Text>
            {catchSize ? <Text style={st.tagSub}>{catchSize} ilms</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  clock: { position: 'absolute', left: 6, top: 6, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 2,
    backgroundColor: 'rgba(5,22,40,.9)', borderWidth: 1, borderColor: '#f4d99c', borderRadius:4 },
  dayDot: { width: 6, height: 6, marginRight: 6, transform:[{rotate:'45deg'}] },
  clockText: { color: '#ffedcb', fontSize: 12, fontFamily: 'Pixel-Bold' },
  tagWrap: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' },
  tag: { paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#0C1230', borderWidth: 2, borderColor: '#E8ECFF', alignItems: 'center' },
  tagText: { color: '#F0F2FF', fontSize: 14, fontFamily: 'Pixel' },
  tagName: { color: '#FFD86A', fontFamily: 'Pixel-Bold' },
  tagSub: { color: '#B8C4E8', fontSize: 11, fontFamily: 'Pixel' },
});
