// Craftzilla's workshop, in pixel art (art/make_pixel_craft.py): Biscuit the crafter, his paws cupped round a crystal.
// While he works the crystal bobs, pulses and changes colour, faster and faster, goes white-hot at the end and bursts
// into glitter; then the result's icon pops up and Biscuit cheers (or the crystal fizzles and his ears droop).
// The workshop clock only redraws the artwork. CraftScreen owns the running craft and its outcome.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, ImageSourcePropType, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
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
const DOG = { w: 64, h: 80, x: 48, y: 34, frames: ['hold0', 'hold1', 'work0', 'work1', 'wow', 'cheer', 'oops'] };
const CRY = { w: 16, h: 24, x: DOG.x + 24, y: DOG.y + 50, rows: 9, white: 8 };
const CX = CRY.x + CRY.w / 2, CY = CRY.y + CRY.h / 2;       // the crystal's middle: where the glitter starts
const GLITTER = ['#FFFFFF', '#FFE27A', '#FFB3E6', '#9EE8FF'];
const BURST_MS = 1700;
const RESULT_MS = BURST_MS + 900;
const TAU = Math.PI * 2;

export type Phase = 'idle' | 'work' | 'done' | 'fail';
export type Burst = { at: number; kind: 'nq' | 'hq' | 'fail'; icon?: string; label?: string } | null;

// Integrate the speed over elapsed craft time. Multiplying an epoch timestamp by a changing
// speed jumps between unrelated frames, even if the two draws are only milliseconds apart.
export function workshopPose(elapsed: number, duration: number, element: number, reduced: boolean) {
  const t = Math.max(0, Math.min(elapsed, duration));
  const k = duration > 0 ? t / duration : 0;
  const turns = t * (0.45 + k * 0.5);
  const wave = Math.sin(TAU * turns);
  const hot = Math.max(0, (100 * k - 85) / 15);
  const gather = Math.max(0, (10 * k - 9));
  return {
    k, turns, hot, gather,
    pose: k >= 0.9 ? 'wow' : reduced || wave >= 0 ? 'work0' : 'work1',
    other: (element + 1 + Math.floor(turns) % 7) % 8,
    blend: reduced ? 0 : (0.5 - 0.5 * Math.cos(TAU * turns)) * (0.25 + 0.35 * k),
    bob: reduced ? 0 : Math.round(wave * (1 + k) - 5 * gather),
    pulse: reduced ? 1 : 1 + 0.06 * wave + 0.12 * hot,
  };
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
      <Image source={src} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: -col * w, top: -row * h, width: cols * w, height: rows * h }} />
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
  const result = since >= 0 && since < RESULT_MS;
  const cadence = result ? 50 : phase === 'work' ? 1000 / 15 : 600;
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
  const bob = work ? pose.bob : motion ? Math.round(Math.sin(now / 700)) : 0;
  const shimmer = motion ? Math.floor(work ? turns * 2 : now / 1200) % 2 : 0;
  const showCrystal = !result && (work || phase === 'idle');
  const glow = work ? 0.18 + 0.23 * k : 0.1;
  const glowSize = (26 + 22 * k + 8 * hot) * P;
  const fail = result && burst?.kind === 'fail';
  const hq = result && burst?.kind === 'hq';
  const bursting = motion && result && since < BURST_MS;
  const frame = result ? (fail ? 'oops' : 'cheer') : phase === 'fail' ? 'oops' : phase === 'done' ? 'cheer'
    : work ? pose.pose : motion && Math.floor(now / 600) % 2 ? 'hold1' : 'hold0';
  const hop = bursting && hq && since < 500 ? Math.round(4 * Math.sin(Math.PI * since / 500)) : 0;
  const sparks: React.ReactNode[] = [];
  if (showCrystal && work && motion) {
    // Crystal fragments travel in a shallow orbit, folding into the crystal in the final three seconds.
    const radius = (21 + 9 * k) * (1 - gather);
    for (let i = 0; i < 8; i++) {
      const a = TAU * (i / 8 + turns * 0.3);
      const size = Math.sin(a) > 0 ? 2 : 1;
      const x = CX + radius * Math.cos(a);
      const y = CY + bob + radius * Math.sin(a) * 0.39;
      sparks.push(<View key={i} pointerEvents="none" style={{ position: 'absolute',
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
      const twinkle = fail ? 1 : (Math.floor(now / 70 + i) % 3 === 0 ? 0.35 : 1);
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
            backgroundColor: '#150B14', opacity: 0.4 - hop * 0.04, borderRadius: 4 * P }} />
          {showCrystal ? <View pointerEvents="none" style={{ position: 'absolute', left: CX * P - glowSize / 2, top: (CY + bob) * P - glowSize / 2,
            width: glowSize, height: glowSize, borderRadius: glowSize / 2, backgroundColor: hot > 0.5 ? '#FFFFFF' : color, opacity: glow }} /> : null}
          <Frame src={PICS.biscuit} fw={DOG.w} fh={DOG.h} col={DOG.frames.indexOf(frame)} row={0} cols={DOG.frames.length} rows={1} x={DOG.x} y={DOG.y - hop} P={P} />
          {sparks}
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
          {ring >= 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: (CX - 8 - 44 * ring) * P, top: (CY - 8 - 44 * ring) * P,
            width: (16 + 88 * ring) * P, height: (16 + 88 * ring) * P, borderRadius: (8 + 44 * ring) * P, borderWidth: Math.max(1, 2 * P * (1 - ring)),
            borderColor: burst?.kind === 'hq' ? '#FFD24A' : '#FFFFFF', opacity: 0.9 * (1 - ring) }} /> : null}
          {bits}
          {pop > 0 && burst ? (
            <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 0, right: 0, top: 6 * P, alignItems: 'center', opacity: Math.min(1, pop * 2) }}>
              {burst.icon ? <Image source={{ uri: burst.icon }} resizeMode="contain"
                style={{ width: 16 * P * popScale, height: 16 * P * popScale }} /> : null}
              {burst.label ? <Text style={[st.pop, { fontSize: Math.max(11, 7 * P), color: fail ? '#FFD3C8' : hq ? '#FFE27A' : '#FFFFFF' }]}>{burst.label}</Text> : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { width: '100%', backgroundColor: '#4A382C', borderRadius: 8, overflow: 'hidden' },
  pop: { fontFamily: 'Pixel-Bold', textAlign: 'center', backgroundColor: 'rgba(24,13,39,0.86)', borderRadius: 5, paddingHorizontal: 8,
    paddingVertical: 2, textShadowColor: '#2A1840', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 }, marginTop: 2 },
});
