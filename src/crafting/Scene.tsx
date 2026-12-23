// Craftzilla's workshop, in pixel art (art/make_biscuit.cjs): Biscuit the crafter, his paws cupped round a crystal.
// While he works the crystal bobs, pulses and changes colour, faster and faster, goes white-hot at the end and bursts
// into glitter; then the result's icon pops up and Biscuit cheers (or the crystal fizzles and his ears droop).
// The workshop clock only redraws the artwork. CraftScreen owns the running craft and its outcome.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, ImageSourcePropType, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import motionData from './motion.json';
import { ELEMENT_COLORS } from './engine';
import { useVentureFocus } from '../ventures/playback';

export const SCENE_RATIO = 160 / 120;
const pixelArt: {imageRendering?: 'pixelated'} = Platform.OS === 'web' ? {imageRendering: 'pixelated'} : {};
const GW = 160, GH = 120;
const PICS = {
  workshop: require('../../assets/craft/workshop.png'),
  biscuit: require('../../assets/craft/biscuit.png'),
  crystal: require('../../assets/craft/crystal.png'),
};
const DOG = { w: 64, h: 80, x: 48, y: 34, cols:8, rows:3 };
const CRY = { w: 16, h: 24, x: DOG.x + 24, y: DOG.y + 50, rows: 9, white: 8 };
const CX = CRY.x + CRY.w / 2, CY = CRY.y + CRY.h / 2;       // the crystal's middle: where the glitter starts
const GLITTER = ['#FFFFFF', '#FFE27A', '#FFB3E6', '#9EE8FF'];
const BURST_MS = 1700;
const RESULT_MS = motionData.nq.length * 1000 / motionData.fps;
const TAU = Math.PI * 2;

export type Phase = 'idle' | 'work' | 'done' | 'fail';
export type Burst = { at: number; kind: 'nq' | 'hq' | 'fail'; icon?: string; label?: string } | null;

// The addon reads the same samples in motion.lua. Only the drawing clock
// uses these values. CraftScreen is still the sole owner of completion and rewards.
export function workshopPose(elapsed: number, duration: number, element: number, reduced: boolean) {
  const k = duration > 0 ? Math.min(1, Math.max(0, elapsed / duration)) : 0;
  const index = k * (motionData.work.length - 1);
  const i = Math.floor(index);
  const [frame, , bob, shimmer, offset, blend, pulse, hot, gather, angle, glow] = motionData.work[i];
  // Interpolate the orbit through missed ticks while the sprites stay on their pixel grid.
  const turns = angle + (index-i) * ((motionData.work[i+1]?.[9] ?? angle) - angle);
  return {
    k, turns, gather, hot: reduced ? 0 : hot,
    pose:k >= .9 ? 'wow' : frame === 3 ? 'work1' : 'work0',
    frame: reduced ? (k >= .9 ? 4 : 2) : frame,
    other: (element + offset) % 8,
    blend: reduced ? 0 : blend, bob: reduced ? 0 : bob,
    pulse: reduced ? 1 : pulse, shimmer: reduced ? 0 : shimmer, glow: reduced ? .24 : glow,
  };
}

export function reaction(kind: NonNullable<Burst>['kind'], sinceMs: number, reduced: boolean) {
  if (sinceMs < 0 || sinceMs >= RESULT_MS) return null;
  if (reduced) return [kind === 'fail' ? 6 : 5, 0];
  return motionData[kind][Math.floor(sinceMs * motionData.fps / 1000)];
}

function useWorkshopMotion(visible: boolean) {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (!visible) return;
    let waiting = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { waiting = false; setReduced(value); });
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (waiting) setReduced(value); }, () => {});
    return () => { waiting = false; sub?.remove(); };
  }, [visible]);
  return visible && !reduced;
}

/** One frame of a sprite sheet, on the pixel grid. */
function Frame({ src, fw, fh, col, row, cols, rows, x, y, P, opacity = 1, scale = 1 }: {
  src: ImageSourcePropType; fw: number; fh: number; col: number; row: number; cols: number; rows: number; x: number; y: number;
  P: number; opacity?: number; scale?: number;
}) {
  const w = fw * P * scale, h = fh * P * scale;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: Math.round(x * P - (w - fw * P) / 2), top: Math.round(y * P - (h - fh * P) / 2),
      width: w, height: h, overflow: 'hidden', opacity }}>
      <Image accessible={false} fadeDuration={0} source={src} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: -col * w, top: -row * h, width: cols * w, height: rows * h }} />
    </View>
  );
}

export default function Scene({ phase, element, start, seconds, burst, active = true }: {
  phase: Phase; element: number; start: number; seconds: number; burst: Burst; active?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const visible = useVentureFocus(active && width > 0);
  const motion = useWorkshopMotion(visible);
  const [, draw] = useState(0);
  const now = Date.now();
  const since = burst ? now - burst.at : Infinity;
  const response = burst ? reaction(burst.kind, since, !motion) : null;
  const result = response !== null;
  const cadence = result || phase === 'work' ? 1000 / motionData.fps : 100;
  useEffect(() => {
    if (!visible) return;
    const redraw = () => draw(n => n + 1);
    if (motion) {
      const timer = setInterval(redraw, cadence);
      return () => clearInterval(timer);
    }
    // A stationary result still needs to clear after a single craft.
    if (result && burst) {
      const timer = setTimeout(redraw, Math.max(1, burst.at + RESULT_MS - Date.now()));
      return () => clearTimeout(timer);
    }
  }, [visible, motion, cadence, result, burst]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const P = width / GW;
  const color = ELEMENT_COLORS[element] || ELEMENT_COLORS[0];
  const work = phase === 'work';
  const elapsed = work ? (now - start) / 1000 : 0;
  const pose = workshopPose(elapsed, seconds, element, !motion);
  const { k, other, blend, pulse, hot, gather, turns } = pose;
  const idle = motionData.idle[Math.floor(now * motionData.fps / 1000) % motionData.idle.length];
  const bob = work ? pose.bob : motion ? idle[2] : 0;
  const shimmer = work ? pose.shimmer : motion ? idle[3] : 0;
  const showCrystal = !result && (work || phase === 'idle');
  const glow = work ? pose.glow : .1;
  const glowSize = (26 + 22 * k + 8 * hot) * P;
  const fail = result && burst?.kind === 'fail';
  const hq = result && burst?.kind === 'hq';
  const bursting = motion && result && since < BURST_MS;
  const frame = response?.[0] ?? (phase === 'fail' ? 6 : phase === 'done' ? 5
    : work ? pose.frame : motion ? idle[0] : 0);
  const hop = response?.[1] ?? 0;
  const far: React.ReactNode[] = [], near: React.ReactNode[] = [];
  if (showCrystal && work && motion) {
    // Crystal fragments travel in a shallow orbit, folding into the crystal in the final three seconds.
    const radius = (21 + 9 * k) * (1 - gather);
    for (let i = 0; i < 8; i++) {
      const a = TAU * (i / 8 + turns * 0.3);
      const size = Math.sin(a) > 0 ? 2 : 1;
      const x = CX + radius * Math.cos(a);
      const y = CY + bob + radius * Math.sin(a) * 0.39;
      (size === 2 ? near : far).push(<View key={i} pointerEvents="none" style={{ position: 'absolute',
        left: Math.round((x - size / 2) * P), top: Math.round((y - size / 2) * P), width: size * P, height: size * P,
        opacity: (0.4 + 0.6 * k) * (1 - gather), backgroundColor: i % 2 ? color : '#FFF9D7', transform: [{ rotate: '45deg' }] }} />);
    }
  }

  // the burst: glitter flies out and falls; a break gives grey puffs that drift up
  const bits: React.ReactNode[] = [];
  if (bursting && burst && P > 0) {
    const t = since / 1000;
    const n = fail ? 9 : hq ? 54 : 30;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + (burst.at % 7);
      const v = fail ? 6 + (i % 4) * 3 : 14 + ((i * 37) % 46);
      const x = CX + Math.cos(a) * v * t * (fail ? 0.6 : 1);
      const y = fail ? CY - 6 - (10 + i * 1.5) * t : CY + Math.sin(a) * v * t - 22 * t + 30 * t * t;
      const life = fail ? 1.1 : 1.0 + (i % 5) * 0.16;
      if (t > life) continue;
      const size = (fail ? 4 + (i % 3) : 2 + (i % 3)) * (1 - 0.4 * (t / life));
      const twinkle = fail ? 1 : (Math.floor(since / 70 + i) % 3 === 0 ? 0.35 : 1);
      bits.push(<View key={i} pointerEvents="none" style={{ position: 'absolute', left: (x - size / 2) * P, top: (y - size / 2) * P,
        width: size * P, height: size * P, borderRadius: fail ? size * P : 0, opacity: Math.min(1, 2.4 * (1 - t / life)) * twinkle,
        backgroundColor: fail ? '#B8B4C4' : (i % 3 === 0 ? color : burst.kind === 'hq' && i % 3 === 1 ? '#FFD24A' : GLITTER[i % GLITTER.length]),
        transform: fail ? [] : [{ rotate: '45deg' }] }} />);
    }
  }
  const ring = bursting && !fail && since < 520 ? since / 520 : -1;
  const pop = result ? (motion ? Math.min(1, Math.max(0, (since - 250) / 220)) : 1) : 0;
  const popScale = !motion ? 1 : pop < 1 ? 0.3 + 0.9 * pop : 1 + 0.2 * Math.max(0, 1 - (since - 470) / 180);

  return (
    <View onLayout={onLayout} style={[st.box, { aspectRatio: SCENE_RATIO }]}>
      {P > 0 ? (
        <>
          <Image source={PICS.workshop} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: 0, top: 0, width: GW * P, height: GH * P }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 56 * P, top: 109 * P, width: 48 * P, height: 7 * P,
            backgroundColor: '#150B14', opacity: Math.max(.08, .4 - hop * .04), borderRadius: 4 * P }} />
          {showCrystal ? <View pointerEvents="none" style={{ position: 'absolute', left: CX * P - glowSize / 2, top: (CY + bob) * P - glowSize / 2,
            width: glowSize, height: glowSize, borderRadius: glowSize / 2, backgroundColor: hot > 0.5 ? '#FFFFFF' : color, opacity: glow }} /> : null}
          <Frame src={PICS.biscuit} fw={DOG.w} fh={DOG.h} col={frame % DOG.cols} row={Math.floor(frame / DOG.cols)} cols={DOG.cols} rows={DOG.rows} x={DOG.x} y={DOG.y - hop} P={P} />
          {far}
          {showCrystal ? (
            <>
              <Frame src={PICS.crystal} fw={CRY.w} fh={CRY.h} col={shimmer} row={element} cols={2} rows={CRY.rows} x={CRY.x} y={CRY.y + bob} P={P}
                scale={pulse} opacity={phase === 'idle' ? 0.9 : 1} />
              {blend > 0.02 ? <Frame src={PICS.crystal} fw={CRY.w} fh={CRY.h} col={shimmer} row={other} cols={2} rows={CRY.rows} x={CRY.x} y={CRY.y + bob}
                P={P} scale={pulse} opacity={blend} /> : null}
              {hot > 0 ? <Frame src={PICS.crystal} fw={CRY.w} fh={CRY.h} col={shimmer} row={CRY.white} cols={2} rows={CRY.rows} x={CRY.x} y={CRY.y + bob}
                P={P} scale={pulse} opacity={hot} /> : null}
            </>
          ) : null}
          {near}
          {ring >= 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: (CX - 8 - 44 * ring) * P, top: (CY - 8 - 44 * ring) * P,
            width: (16 + 88 * ring) * P, height: (16 + 88 * ring) * P, borderRadius: (8 + 44 * ring) * P, borderWidth: Math.max(1, 2 * P * (1 - ring)),
            borderColor: burst?.kind === 'hq' ? '#FFD24A' : '#FFFFFF', opacity: 0.9 * (1 - ring) }} /> : null}
          {bits}
          {pop > 0 && burst ? (
            <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 0, right: 0, top: 6 * P, alignItems: 'center', opacity: Math.min(1, pop * 2) }}>
              {burst.icon ? <Image source={{ uri: burst.icon }} resizeMode="contain"
                style={{ width: 16 * P * popScale, height: 16 * P * popScale }} /> : null}
              {burst.label ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.75} style={[st.pop, { fontSize: Math.max(11, 7 * P), color: fail ? '#FFD3C8' : hq ? '#FFE27A' : '#FFFFFF' }]}>{burst.label}</Text> : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { width: '100%', backgroundColor: '#4A382C', borderRadius: 8, overflow: 'hidden' },
  pop: { maxWidth:'96%', fontFamily: 'Pixel-Bold', textAlign: 'center', backgroundColor: 'rgba(24,13,39,0.86)', borderRadius: 5, paddingHorizontal: 8,
    paddingVertical: 2, textShadowColor: '#2A1840', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 }, marginTop: 2 },
});
