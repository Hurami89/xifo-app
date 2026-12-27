// The stable only draws the last game snapshot. A tending animation never changes care or growth.
import React, { useEffect, useRef } from 'react';
import { Image, ImageSourcePropType, Platform, StyleSheet, View } from 'react-native';
import type { Visit } from './raising';
import { usePlayback, useVentureFocus } from '../ventures/playback';

export const STABLE_RATIO = 200 / 116;
const pixelArt = Platform.OS === 'web' ? { imageRendering: 'pixelated' as const } : {};
type Layer = [string, number, number, number];
type Motion = {
  fps: number;
  actions: Record<string, string>;
  sheets: Record<string, number[]>;
  clips: Record<string, Layer[][]>;
  food: Record<number, number>;
  traits: Record<string, [number, number, number, number][][]>;
};
const motion: Motion = require('./motion.json');
const sheets: Record<string, ImageSourcePropType> = {
  traits: require('../../assets/stable/traits.png'),
  adolescent: require('../../assets/stable/adolescent.png'),
  adolescent_bite: require('../../assets/stable/adolescent_bite.png'),
  adolescent_step: require('../../assets/stable/adolescent_step.png'),
  adult: require('../../assets/stable/adult.png'),
  adult_bite: require('../../assets/stable/adult_bite.png'),
  adult_step: require('../../assets/stable/adult_step.png'),
  basket: require('../../assets/stable/basket.png'),
  biscuit: require('../../assets/stable/biscuit.png'),
  chick: require('../../assets/stable/chick.png'),
  chick_bite: require('../../assets/stable/chick_bite.png'),
  chick_step: require('../../assets/stable/chick_step.png'),
  glint: require('../../assets/stable/glint.png'),
  heart: require('../../assets/stable/heart.png'),
  horizon: require('../../assets/stable/horizon.png'),
  joy: require('../../assets/stable/joy.png'),
  light: require('../../assets/stable/light.png'),
  nest: require('../../assets/stable/nest.png'),
  offer: require('../../assets/stable/offer.png'),
  path: require('../../assets/stable/path.png'),
  shade: require('../../assets/stable/shade.png'),
  snack: require('../../assets/stable/snack.png'),
  stall: require('../../assets/stable/stall.png'),
  trot: require('../../assets/stable/trot.png'),
  court: require('../../assets/stable/court.png'),
  guide: require('../../assets/stable/guide.png'),
  sunset: require('../../assets/stable/sunset.png'),
  tales: require('../../assets/stable/tales.png'),
  visions: require('../../assets/stable/visions.png'),
  verge: require('../../assets/stable/verge.png'),
};
const birds = {
  empty: sheets.nest, egg: sheets.nest, chick: sheets.chick,
  adolescent: sheets.adolescent, adult: sheets.adult,
};
const colors = ['yellow', 'black', 'blue', 'red', 'green']; // xi.chocoboRaising.color

type Props = {
  stage: keyof typeof birds;
  color: string | number;
  appearance?: number;
  visit?: Visit;
  onPlayed?: (id: number) => void;
  width?: number;
  active?: boolean;
};

function Sprite({ source, x, y, w, h, frame = 0, cols = 1, rows = 1, portrait = false }: {
  source: ImageSourcePropType; x: number; y: number; w: number; h: number;
  frame?: number; cols?: number; rows?: number; portrait?: boolean;
}) {
  const sw = portrait ? 84 : 200, sh = portrait ? 102 : 116;
  return (
    <View style={{ position: 'absolute', overflow: 'hidden', left: `${100 * x / sw}%`, top: `${100 * y / sh}%`,
      width: `${100 * w / sw}%`, height: `${100 * h / sh}%` }}>
      <Image accessible={false} source={source} resizeMode="stretch" fadeDuration={0}
        style={{ ...pixelArt, position: 'absolute', left: `${-100 * (frame % cols)}%`,
          top: `${-100 * Math.floor(frame / cols)}%`, width: `${cols * 100}%`, height: `${rows * 100}%` }} />
    </View>
  );
}

type BirdProps = Pick<Props, 'stage' | 'color' | 'appearance'>;

// The trainer sends saved appearance bits in progress.a. Each pose has its
// own talon, tail and beak crops. Only the tail varies with plumage.
function markings(mask: number, sheet: string, pose: number, color: number, x: number, y: number, portrait = false) {
  const crops = motion.traits[sheet]?.[pose];
  if (!mask || !crops) return null;
  const [w, h, cols, rows] = motion.sheets.traits;
  return crops.map(([index, dx, dy, stride], bit) => mask & (1 << bit) ?
    <Sprite key={bit} source={sheets.traits} x={x + dx} y={y + dy} frame={index + color * stride}
      {...{ w, h, cols, rows, portrait }} /> : null);
}

function plumage(stage: BirdProps['stage'], color: BirdProps['color']) {
  const inNest = stage === 'empty' || stage === 'egg';
  const name = String(color).trim().toLowerCase();
  const index = /^[0-4]$/.test(name) ? Number(name) : Math.max(0, colors.indexOf(name));
  const row = inNest ? Number(stage === 'egg') : index;
  const coat = stage === 'chick' || stage === 'adolescent' ? 'yellow' : colors[index];
  const label = stage === 'empty' ? 'an empty nest' : stage === 'egg' ? 'a speckled egg' :
    `a ${coat} ${stage} chocobo`;

  return { label, row, rows: inNest ? 2 : 5 };
}

// Use the same first frame and baseline at every age in the growth chart.
export function StagePortrait({ stage, color, appearance = 0 }: BirdProps) {
  const { label, row, rows } = plumage(stage, color);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.portrait}>
      <Image accessible={false} source={birds[stage]} resizeMode="stretch" fadeDuration={0}
        style={{ ...pixelArt, position: 'absolute', top: `${-100 * row}%`, left: 0,
          width: '400%', height: `${rows * 100}%` }} />
      {stage === 'adult' && markings(appearance, stage, 0, row, 0, 0, true)}
    </View>
  );
}

// This timeline consumes game acknowledgements, never taps or launcher receipts.
function animation(visit: Visit | undefined, stage: Props['stage']) {
  const age = ['chick', 'adolescent', 'adult'].indexOf(stage);
  if (!visit) return;
  let key = motion.actions[visit.action];
  if (key === 'feed') key = 'feed' + age;
  if (key === 'walk' && age < 0) return;
  if (key === 'walk' && visit.outcome === 3) key = 'whistle';
  if (key === 'giveup' && stage === 'egg') key = 'giveupEgg';
  if (visit.action === 'finish' && visit.outcome !== 1) key = 'lost';
  return motion.clips[key];
}

export default function StableScene({stage, color, appearance = 0, visit, onPlayed, width, active = true}: Props) {
  const visible = useVentureFocus(active);
  const { running, reduced, time } = usePlayback(visible);
  if (visit?.action === 'giveup' || visit?.action === 'retire') {
    stage = visit.priorStage === 1 ? 'egg' : visit.priorStage === 2 ? 'chick' :
      visit.priorStage === 3 ? 'adolescent' : 'adult';
    color = visit.color ?? color;
    appearance = visit.appearance ?? appearance;
  }
  const { label, row } = plumage(stage, color);
  const clip = animation(visit, stage);
  const clock = useRef({id: 0, elapsed: 0, previous: -1});
  const id = visit?.id;
  useEffect(() => {
    // The same receipt may be replayed. Leaving a clip clears its playhead.
    if (!id) {
      if (clock.current.id) clock.current = {id: 0, elapsed: 0, previous: -1};
      return;
    }
    if (!visible) {
      clock.current.previous = -1;
      return;
    }
    if (!clip) { onPlayed?.(id); return; }
    if (reduced) {
      // A single still lets reduced-motion users see the same outcome.
      const timeout = setTimeout(() => onPlayed?.(id), 2400);
      return () => clearTimeout(timeout);
    }
    const t = clock.current;
    if (t.id !== id) { t.id = id; t.elapsed = 0; t.previous = -1; }
    if (t.previous >= 0) t.elapsed += Math.min(.25, Math.max(0, time - t.previous));
    t.previous = time;
    if (t.elapsed * motion.fps >= clip.length) onPlayed?.(id);
  }, [clip, id, visible, reduced, time, onPlayed]);
  const seconds = clock.current.id === id ? clock.current.elapsed : 0;
  const layers = clip
    ? clip[reduced ? 18 : Math.min(clip.length - 1, Math.floor(seconds * motion.fps))]
    : motion.clips.idle[running ? Math.floor(time * motion.fps) % motion.clips.idle.length : 0];
  const description = visit?.action === 'buy' ? 'Biscuit stocking the basket with supplies' :
    visit?.action === 'date' ? 'Biscuit chaperoning a chocobo honeymoon' :
    visit?.action === 'story' ? 'Biscuit reading to ' + label :
    visit?.action === 'compete' ? 'Biscuit cheering on ' + label :
    visit?.action === 'giveup' || visit?.action === 'retire' ? 'Biscuit waving goodbye to ' + label :
    visit?.action === 'walk' ? 'Biscuit walking with ' + label :
    visit?.action === 'feed' ? 'Biscuit feeding ' + label : 'Biscuit tending ' + label + ' in the stable';
  const count: Record<string, number> = {};
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={description}
      style={[styles.stable, { width: width ?? '100%' }]}>
      {layers.map(([key, frame, x, y]) => {
        const pose = frame;
        let name = key;
        if (key === 'bird' || key === 'step' || key === 'bite') {
          name = stage === 'egg' || stage === 'empty' ? 'nest' : stage + (key === 'bird' ? '' : '_' + key);
          frame += row * motion.sheets[name][2];
        } else if (key === 'grown' || key === 'partner' || key === 'rival' || key === 'depart') {
          name = key === 'partner' ? 'court' : key === 'grown' ? 'adult' : 'adult_step';
          const main = visit?.color ?? row;
          const shade = key === 'partner' ? visit?.partner ?? (main + 1) % 5 :
            key === 'rival' ? (main + 1) % 5 : main;
          frame += shade * motion.sheets[name][2];
        } else if (key === 'shadow') {
          name = 'shade';
          frame = Number(stage === 'chick');
        } else if (key === 'snack' && visit) {
          frame += 3 * (motion.food[visit.arg % 65536] || 0);
        }
        if (key === 'heart' && stage === 'empty' && !clip) return null;
        const [w, h, cols, rows] = motion.sheets[name];
        count[name] = (count[name] || 0) + 1;
        const ownBird = key === 'bird' || key === 'step' || key === 'bite' ||
          (visit?.action === 'retire' && (key === 'grown' || key === 'depart'));
        return <React.Fragment key={name + count[name]}>
          <Sprite source={sheets[name]} {...{x, y, w, h, frame, cols, rows}} />
          {ownBird && visit?.action !== 'card' && stage === 'adult' && markings(appearance, name, pose, row, x, y)}
        </React.Fragment>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  portrait: { width: '100%', aspectRatio: 84 / 102, overflow: 'hidden' },
  stable: { aspectRatio: STABLE_RATIO, borderRadius: 8, overflow: 'hidden', backgroundColor: '#633139' },
});
