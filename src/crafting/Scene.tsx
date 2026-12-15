// Craftzilla's workshop, in pixel art (art/make_pixel_craft.py): Biscuit the crafter, his paws cupped round a crystal.
// While he works the crystal bobs, pulses and changes colour, faster and faster, goes white-hot at the end and bursts
// into glitter; then the result's icon pops up and Biscuit cheers (or the crystal fizzles and his ears droop).
// Plain React Native views and images on a 160x120 pixel grid, stepping 30 times a second, like the fishing scene.
import React, { useEffect, useRef, useState } from 'react';
import { Image, ImageSourcePropType, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import { ELEMENT_COLORS } from './engine';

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

export type Phase = 'idle' | 'work' | 'done' | 'fail';
export type Burst = { at: number; kind: 'nq' | 'hq' | 'fail'; icon?: string; label?: string } | null;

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
  const [now, setNow] = useState(Date.now());
  const moving = active && (phase === 'work' || (burst !== null && now - burst.at < BURST_MS + 200));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), moving ? 33 : 400);
    return () => clearInterval(t);
  }, [active, moving]);
  const seen = useRef(0);
  if (burst && burst.at !== seen.current) seen.current = burst.at;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const P = width / GW;
  const color = ELEMENT_COLORS[element] || ELEMENT_COLORS[0];
  const k = phase === 'work' && seconds > 0 ? Math.max(0, Math.min(1, (now - start) / (seconds * 1000))) : 0;   // 0..1 through the craft
  const since = burst ? now - burst.at : Infinity;
  const bursting = since >= 0 && since < BURST_MS;

  // Biscuit: calm when idle, tongue out at work, wide-eyed for the last moments, then a cheer or an "oops"
  let frame = Math.floor(now / 600) % 2 ? 'hold1' : 'hold0';
  if (phase === 'work') frame = k > 0.9 ? 'wow' : (Math.floor(now / 280) % 2 ? 'work1' : 'work0');
  if (bursting || phase === 'done' || phase === 'fail') frame = (burst?.kind === 'fail' || phase === 'fail') ? 'oops' : 'cheer';
  if (!bursting && phase !== 'work' && since > BURST_MS + 900) frame = Math.floor(now / 600) % 2 ? 'hold1' : 'hold0';

  // the crystal: it shimmers through the other elements' colours, quicker as the craft goes on, and ends white-hot
  const speed = 1 + k * 5;
  const cycle = (now / 1000) * speed;
  const other = (element + 1 + (Math.floor(cycle / 2) % 7)) % 8;
  const blend = phase === 'work' ? (0.5 - 0.5 * Math.cos(cycle * Math.PI)) * (0.35 + 0.5 * k) : 0;
  const hot = phase === 'work' && k > 0.85 ? (k - 0.85) / 0.15 : 0;
  const bob = phase === 'work' ? Math.round(Math.sin(now / (260 - 140 * k)) * (1 + k)) : Math.round(Math.sin(now / 700));
  const pulse = phase === 'work' ? 1 + 0.08 * Math.sin(now / (160 - 90 * k)) + 0.18 * hot : 1;
  const shimmer = Math.floor(now / (phase === 'work' ? 220 : 700)) % 2;
  const showCrystal = !bursting && (phase === 'work' || phase === 'idle') && !(burst && since < BURST_MS + 900);
  const glow = phase === 'work' ? 0.18 + 0.3 * k + 0.12 * Math.sin(now / 200) : 0.1;
  const glowSize = (26 + 30 * k + 14 * hot) * P;

  // the burst: glitter flies out and falls; a break gives grey puffs that drift up
  const bits: React.ReactNode[] = [];
  if (bursting && burst && P > 0) {
    const t = since / 1000;
    const fail = burst.kind === 'fail';
    const n = fail ? 9 : burst.kind === 'hq' ? 120 : 76;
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
  const ring = burst && burst.kind !== 'fail' && since >= 0 && since < 520 ? since / 520 : -1;
  const flash = burst && since >= 0 && since < 260 && burst.kind !== 'fail' ? 0.85 * (1 - since / 260) : 0;
  const pop = burst && burst.kind !== 'fail' && since >= 250 && since < BURST_MS + 900 ? Math.min(1, (since - 250) / 220) : 0;
  const popScale = pop < 1 ? 0.3 + 0.9 * pop : 1 + 0.2 * Math.max(0, 1 - (since - 470) / 180);

  return (
    <View onLayout={onLayout} style={[st.box, { aspectRatio: SCENE_RATIO }]}>
      {P > 0 ? (
        <>
          <Image source={PICS.workshop} resizeMode="stretch" style={{ ...pixelArt, position: 'absolute', left: 0, top: 0, width: GW * P, height: GH * P }} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: phase === 'work' ? 0.05 + 0.1 * k : 0 }]} />
          {showCrystal ? <View pointerEvents="none" style={{ position: 'absolute', left: CX * P - glowSize / 2, top: (CY + bob) * P - glowSize / 2,
            width: glowSize, height: glowSize, borderRadius: glowSize / 2, backgroundColor: hot > 0.5 ? '#FFFFFF' : color, opacity: glow }} /> : null}
          <Frame src={PICS.biscuit} fw={DOG.w} fh={DOG.h} col={DOG.frames.indexOf(frame)} row={0} cols={DOG.frames.length} rows={1} x={DOG.x} y={DOG.y} P={P} />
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
          {flash > 0 ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF', opacity: flash }]} /> : null}
          {pop > 0 && burst ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 6 * P, alignItems: 'center', opacity: Math.min(1, pop * 2) }}>
              {burst.icon ? <Image source={{ uri: burst.icon }} resizeMode="contain"
                style={{ width: 16 * P * popScale, height: 16 * P * popScale }} /> : null}
              {burst.label ? <Text style={[st.pop, { fontSize: Math.max(11, 7 * P), color: burst.kind === 'hq' ? '#FFE27A' : '#FFFFFF' }]}>{burst.label}</Text> : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { width: '100%', backgroundColor: '#4A382C', borderRadius: 8, overflow: 'hidden' },
  pop: { fontFamily: 'Pixel-Bold', textAlign: 'center', textShadowColor: '#2A1840', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 }, marginTop: 2 },
});
