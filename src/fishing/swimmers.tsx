import React from 'react';
import { Image, Platform, View } from 'react-native';
import { FISH_PX } from './sprites';

// art/make_angler.cjs verifies this order against the atlas. New catches without art
// fall back to the individual sprites, including all equipment and other items.
export const SWIM_IDS: readonly number[] = [
  2216, 4288, 4289, 4290, 4291, 4304, 4306, 4307, 4310, 4313, 4314, 4315, 4316,
  4317, 4318, 4354, 4360, 4361, 4379, 4383, 4384, 4385, 4399, 4401, 4402, 4403,
  4426, 4427, 4428, 4429, 4443, 4451, 4454, 4461, 4462, 4464, 4469, 4470, 4471,
  4472, 4473, 4474, 4477, 4478, 4479, 4480, 4481, 4482, 4483, 4484, 4485, 4500,
  4501, 4514, 4515, 4528, 4579, 4580, 5121, 5125, 5126, 5128, 5130, 5131, 5132,
  5133, 5135, 5136, 5137, 5138, 5139, 5141, 5447, 5448, 5449, 5450, 5451, 5452,
  5453, 5454, 5455, 5456, 5457, 5458, 5459, 5460, 5461, 5462, 5463, 5464, 5465,
];
const COLS = 28, FRAMES = 8, ROWS = Math.ceil(SWIM_IDS.length * FRAMES * 2 / COLS);
const atlas = require('../../assets/angler/swimmers.png');
const order = new Map(SWIM_IDS.map((id, i) => [id, i]));
const crisp: { imageRendering?: 'pixelated' } = Platform.OS === 'web' ? { imageRendering: 'pixelated' } : {};

export const hasSwimmer = (id: number) => order.has(id);
export function swimCell(id: number, cycle: number, shadow = false) {
  const index = order.get(id);
  if (index === undefined) return null;
  const step = Math.floor((cycle - Math.floor(cycle)) * FRAMES);
  const cell = (index + (shadow ? SWIM_IDS.length : 0)) * FRAMES + step;
  return { col: cell % COLS, row: Math.floor(cell / COLS) };
}

type SwimmerProps = {
  fishId: number; x: number; y: number; w: number; h: number; P: number;
  cycle: number; flip: boolean; opacity?: number; shadow?: boolean; angle?: number;
};

/** The centre and dimensions use Scene's grid. Rotate around the centre of the cropped sprite. */
export function Swimmer({ fishId, x, y, w, h, P, cycle, flip, opacity = 1, shadow = false, angle = 0 }: SwimmerProps) {
  const cell = swimCell(fishId, cycle, shadow);
  const sprite = FISH_PX[fishId] || FISH_PX[4401];
  const width = Math.max(1, Math.round(w * P)), height = Math.max(1, Math.round(h * P));
  return (
    <View pointerEvents="none" style={{
      position: 'absolute', left: Math.round(x * P - width / 2), top: Math.round(y * P - height / 2),
      width, height, opacity, overflow: 'hidden',
      transform: [{ rotate: angle + 'deg' }, { scaleX: flip ? -1 : 1 }],
    }}>
      <Image accessible={false} fadeDuration={0} resizeMode="stretch"
        source={cell ? atlas : shadow ? sprite.shadow : sprite.img}
        style={{ ...crisp, position: 'absolute', left: cell ? -cell.col * width : 0, top: cell ? -cell.row * height : 0,
          width: cell ? COLS * width : width, height: cell ? ROWS * height : height }} />
    </View>
  );
}
