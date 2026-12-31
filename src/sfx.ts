// (2026-11-25) Sound for portable fishing and Ventures: short chiptune effects and one music loop each. Everything is
// original: art/make_sounds.py makes the effects, and the music is by JØ, our Head of Music. Two switches, kept on the device: effects and music; both start on.
// Music only plays while its screen is the one showing (Desktop.tsx tells the screen), and never before the first tap on
// the web, where browsers refuse sound until the page has been touched.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { getJSON, setJSON } from './store';

const FX = {
  cast: require('../assets/sounds/sfx/cast.wav'),
  bite: require('../assets/sounds/sfx/bite.wav'),
  hit: require('../assets/sounds/sfx/hit.wav'),
  miss: require('../assets/sounds/sfx/miss.wav'),
  gold: require('../assets/sounds/sfx/gold.wav'),
  catch: require('../assets/sounds/sfx/catch.wav'),
  lost: require('../assets/sounds/sfx/lost.wav'),
  skill: require('../assets/sounds/sfx/skill.wav'),
  reel: require('../assets/sounds/sfx/reel.wav'),
  select: require('../assets/sounds/sfx/select.wav'),
  depart: require('../assets/sounds/sfx/depart.wav'),
  home: require('../assets/sounds/sfx/home.wav'),
  levelup: require('../assets/sounds/sfx/levelup.wav'),
  // Tetra Master (Nalfey's sounds)
  tm_battle: require('../assets/tetra/snd/snd_card_battle.mp3'),
  tm_choose: require('../assets/tetra/snd/snd_choose_card.mp3'),
  tm_coin: require('../assets/tetra/snd/snd_coin.mp3'),
  tm_combo: require('../assets/tetra/snd/snd_combo_woosh.mp3'),
  tm_cursor: require('../assets/tetra/snd/snd_cursor.mp3'),
  tm_error: require('../assets/tetra/snd/snd_error.mp3'),
  tm_flip: require('../assets/tetra/snd/snd_flip_card.mp3'),
  tm_lose_card: require('../assets/tetra/snd/snd_lose_card.mp3'),
  tm_lose: require('../assets/tetra/snd/snd_lose_game.mp3'),
  tm_perfect: require('../assets/tetra/snd/snd_perfect_game.mp3'),
  tm_put: require('../assets/tetra/snd/snd_put.mp3'),
  tm_tie: require('../assets/tetra/snd/snd_tie_game.mp3'),
  tm_win_card: require('../assets/tetra/snd/snd_win_card.mp3'),
  tm_win: require('../assets/tetra/snd/snd_win_game.mp3'),
};
const MUSIC = {
  // (2026-11-26) JØ's tunes for the app (his "Website 8-Bit Version" files): "Just One More Byte" for fishing and
  // "Beyond the Next Hill" for Ventures. The two short loops make_sounds.py writes (bgm/fishing.mp3, bgm/ventures.mp3)
  // are still in the folder and no longer played.
  fishing: require('../assets/sounds/bgm/just_one_more_byte.mp3'),
  ventures: require('../assets/sounds/bgm/beyond_the_next_hill_8bit.mp3'),
  tetra: require('../assets/tetra/snd/mus_quadmist.mp3'),
};
export type Fx = keyof typeof FX;
export type Track = keyof typeof MUSIC;

// A temporary mute is independent of both switches, including across restarts.
let mix = { fx: true, music: true, muted: false, ready: false };
let requested: Track | null = null;
const players: Partial<Record<Fx, AudioPlayer>> = {};
const tracks: Partial<Record<Track, AudioPlayer>> = {};
const listeners = new Set<() => void>();
let playing: Track | null = null;

async function load() {
  const [fx, music, muted] = await Promise.all([
    getJSON('sound.fx', true), getJSON('sound.music', true), getJSON('sound.muted', false),
  ]);
  mix = { fx: fx !== false, music: music !== false, muted: muted === true, ready: true };
  notify();
}
const loaded = load();

function player(name: Fx) {
  if (!players[name]) {
    try { players[name] = createAudioPlayer(FX[name]); } catch { return null; }
  }
  return players[name] || null;
}

/** A short effect (nothing when effects are off). */
export function sfx(name: Fx, volume = 0.8) {
  if (!mix.ready || mix.muted || !mix.fx) return;
  const p = player(name);
  if (!p) return;
  try { p.volume = volume; p.seekTo(0); p.play(); } catch {}
}

let vsrActive = false;
export function reserveMusic(active: boolean) {
  if (vsrActive !== active) { vsrActive = active; apply(); }
}
function apply() {
  const want = mix.ready && mix.music && !mix.muted && !away && !vsrActive ? requested : null;
  if (playing && playing !== want) {
    try { tracks[playing]?.pause(); } catch {}
    playing = null;
  }
  if (want && playing !== want) {
    try {
      if (!tracks[want]) {
        const p = createAudioPlayer(MUSIC[want]);
        p.loop = true;
        p.volume = 0.35;
        tracks[want] = p;
      }
      tracks[want]!.play();
      playing = want;
    } catch {}
  }
}

// the app in the background (or the browser tab hidden): the music stops, and comes back with the app
let away = false;
try {
  AppState.addEventListener('change', (s) => {
    const nowAway = s !== 'active';
    if (nowAway === away) return;
    away = nowAway;
    if (away) {
      try { if (playing) tracks[playing]?.pause(); } catch {}
      playing = null;
    } else {
      apply();
    }
  });
} catch {}

/** The music a screen wants while it shows (null: none). */
export function music(track: Track | null) {
  requested = track;
  apply();
}

function notify() {
  apply();
  listeners.forEach(fn => fn());
}

let writes = Promise.resolve();
function change(update: Partial<Pick<typeof mix, 'fx' | 'music' | 'muted'>>) {
  if (!mix.ready) { void loaded.then(() => change(update)); return; }
  mix = { ...mix, ...update };
  notify();
  writes = writes.then(async () => {
    for (const [key, value] of Object.entries(update)) await setJSON('sound.' + key, value);
  });
}
export function setFx(fx: boolean) { change({fx, muted: false}); }
export function setMusic(music: boolean) { change({music, muted: false}); }

export function toggleMute() {
  if (!mix.ready) { void loaded.then(toggleMute); return; }
  // With both switches off there's no mix to restore. Enable effects only.
  if (!mix.fx && !mix.music) setFx(true);
  else change({muted: !mix.muted});
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
const getMix = () => mix;
export function useSound() {
  return useSyncExternalStore(subscribe, getMix, getMix);
}

/** Plays `track` while `active` is true (the screen is the one showing). */
export function useMusic(track: Track, active: boolean) {
  useEffect(() => {
    if (active) music(track);
    else if (requested === track) music(null);
  }, [track, active]);
  useEffect(() => () => { if (requested === track) music(null); }, [track]);
}
