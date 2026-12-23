import { useEffect, useState } from 'react';
import { AccessibilityInfo, ImageSourcePropType } from 'react-native';
import { useVentureFocus } from './ventures/playback';

export const profileScene: ImageSourcePropType = require('../assets/scenery/moonlight.jpg');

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
