import { useEffect, useState } from 'react';
import { AccessibilityInfo, ImageSourcePropType } from 'react-native';
import { useVentureFocus } from './ventures/playback';

// Original screenshots from the project's WE ARE VANA’DIEL collection. Shared by Home and Play.
const landscape = {
  landing: require('../assets/scenery/landing.jpg'),
  islands: require('../assets/scenery/islands.jpg'),
  canopy: require('../assets/scenery/canopy.jpg'),
  shore: require('../assets/scenery/shore.jpg'),
  plains: require('../assets/scenery/plains.jpg'),
};
export const views = [
  { title: 'Airship Landing', source: landscape.landing },
  { title: 'Island Shallows', source: landscape.shore },
  { title: 'Under the Canopy', source: landscape.canopy },
  { title: 'The Highlands', source: landscape.plains },
  { title: 'Above the Clouds', source: landscape.islands },
];
export const gameViews: Partial<Record<string, ImageSourcePropType>> = {
  fish: landscape.shore,
  vs: landscape.islands,
  wx: landscape.plains,
  vent: require('../assets/scenery/camp.jpg'),
  craft: require('../assets/scenery/forge.jpg'),
  gb: require('../assets/scenery/formation.jpg'),
};

export function useSceneryMotion(active: boolean) {
  const visible = useVentureFocus(active);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let initial = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      initial = false;
      setReduced(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (initial) setReduced(value); }, () => {});
    return () => { initial = false; sub?.remove(); };
  }, []);
  return { visible, reduced, motion: visible && !reduced };
}
