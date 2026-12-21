import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

/** A single capped clock for every visible camp. No timeouts while all scenes are paused. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let frame = 0;
const sample = () => frame;
const sleep = () => () => {};
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    let last = Date.now();
    timer = setInterval(() => {
      const now = Date.now();
      frame += Math.min(0.2, Math.max(0, (now - last) / 1000));
      last = now;
      listeners.forEach(notify => notify());
    }, 1000 / 15);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useVentureFocus(active: boolean) {
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => sub?.remove();
  }, []);
  return active && foreground;
}

// One OS preference listener shared by all stage instances, including rapid tab changes.
const preferences = new Set<() => void>();
let reducedMotion = true;
let detach: (() => void) | undefined;
const readPreference = () => reducedMotion;
function observeMotion(notify: () => void) {
  preferences.add(notify);
  if (!detach) {
    let live = true;
    let changed = false;
    const update = (v: boolean) => {
      if (!live || v === reducedMotion) return;
      reducedMotion = v;
      preferences.forEach(fn => fn());
    };
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', v => { changed = true; update(v); });
    AccessibilityInfo.isReduceMotionEnabled().then(v => { if (!changed) update(v); }, () => { if (!changed) update(false); });
    detach = () => { live = false; sub?.remove(); };
  }
  return () => {
    preferences.delete(notify);
    if (!preferences.size) { detach?.(); detach = undefined; }
  };
}

export function usePlayback(active: boolean) {
  const reduced = useSyncExternalStore(active ? observeMotion : sleep, readPreference, readPreference);
  const running = active && !reduced;
  const time = useSyncExternalStore(running ? subscribe : sleep, sample, sample);
  return { time, running, reduced };
}
