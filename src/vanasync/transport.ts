// One owner for the companion session. Views subscribe to the owner, never to a decoder.
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource, type AudioStatus } from 'expo-audio';

export type TransportState = { position: number; duration: number; playing: boolean; loading: boolean };
export type TransportEvents = {
  status(state: TransportState): void;
  ended(): void;
  error(message: string): void;
  action(command: 'play' | 'pause' | 'next' | 'previous' | 'stop' | 'seek', seconds?: number): void;
};
type Recording = { source: AudioSource; title: string; artist: string; album?: string; radioMode?: boolean };
export type Transport = {
  load(track: Recording, position?: number): void;
  play(): void;
  pause(): void;
  stop(): void;
  seek(seconds: number): void;
  volume(value: number, muted: boolean): void;
  dispose(): void;
};

const seconds = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
const unavailable = 'Audio unavailable. Retry or choose another track.';
const web = Platform.OS === 'web';

function assetURL(source: AudioSource): string {
  if (typeof source === 'string') return source;
  if (source && typeof source === 'object' && source.uri) return source.uri;
  const id = typeof source === 'number' ? source : source?.assetId;
  if (id == null) throw Error('Missing recording');
  // Metro already includes the configured web base path and export hash.
  const asset = Asset.fromModule(id);
  return asset.localUri || asset.uri;
}

// Register only while a recording is owned. Never intercept system volume keys.
function bindKeys(track: Recording, events: TransportEvents) {
  const session = navigator.mediaSession;
  if (!session) return () => {};
  const handlers: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
    play: () => events.action('play'),
    pause: () => events.action('pause'),
    stop: () => events.action('stop'),
    nexttrack: () => events.action('next'),
    previoustrack: () => events.action('previous'),
    seekto: track.radioMode ? undefined : ({ seekTime }) => { if (seekTime != null) events.action('seek', seekTime); },
  };
  const keys = Object.keys(handlers) as MediaSessionAction[];
  for (const key of keys) {
    try { session.setActionHandler(key, handlers[key] ?? null); } catch {} // browser-specific action
  }
  try {
    session.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: track.album });
  } catch {}
  return () => {
    for (const key of keys) { try { session.setActionHandler(key, null); } catch {} }
    try { session.metadata = null; session.playbackState = 'none'; } catch {}
  };
}

export function createTransport(events: TransportEvents): Transport {
  let generation = 0;
  let disposed = false;
  let desired = false;
  let finishedWhilePaused = false;
  let level = 1, mute = false;
  let audio: HTMLAudioElement | undefined;
  let player: AudioPlayer | undefined;
  let requesting = false;
  let afterLock: (() => void) | undefined;
  let releaseLock: (() => void) | undefined;
  let clearKeys: (() => void) | undefined;
  let cleanup: (() => void) | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let resume: (() => void) | undefined;
  let pendingPosition = 0;
  let state: TransportState = { position: 0, duration: 0, playing: false, loading: false };
  // Audio mode is process-wide. Serialize changes so a late Stop can't reset
  // a new session. Keep the mode across queue transitions, not across Stop.
  let nativeMode: Promise<boolean> | undefined;
  let modeQueue = Promise.resolve();
  function changeMode(enabled: boolean) {
    const result = modeQueue.then(async () => {
      if (enabled && !nativeMode) return false;
      await setAudioModeAsync({
        shouldPlayInBackground: enabled,
        playsInSilentMode: enabled || Platform.OS !== 'ios',
        interruptionMode: enabled ? 'doNotMix' : 'mixWithOthers',
        allowsRecording: false, allowsBackgroundRecording: false,
      });
      return true;
    }).catch(() => false); // an older host can still play in the foreground
    modeQueue = result.then(() => {});
    return result;
  }
  function releaseMode() {
    if (!nativeMode) return;
    nativeMode = undefined;
    void changeMode(false);
  }

  function reset() {
    generation++;
    desired = false;
    finishedWhilePaused = false;
    clearTimeout(watchdog);
    watchdog = undefined;
    resume = undefined;
    afterLock = undefined;
    cleanup?.();
    cleanup = undefined;
    if (player) {
      try { player.pause(); } catch {}
      try { player.clearLockScreenControls(); } catch {}
      try { player.remove(); } catch {}
      player = undefined;
    }
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    clearKeys?.();
    clearKeys = undefined;
  }
  function stop() {
    reset();
    releaseMode();
    releaseLock?.();
    releaseLock = undefined;
  }
  function fail(message = unavailable) {
    stop();
    events.error(message);
  }
  function finish() {
    // A decoder can notify us of the last frame after the user has tapped Pause.
    // Respect that pause even if a following song is waiting in the queue.
    if (!desired) { finishedWhilePaused = true; return; }
    reset(); // detach old listeners before the queue synchronously selects its next track
    const token = generation;
    events.ended();
    if (generation === token) stop();
  }
  function report(position: number, duration: number, playing: boolean, loading: boolean) {
    state = { position: seconds(position), duration: seconds(duration), playing, loading };
    if (loading && !watchdog) {
      watchdog = setTimeout(() => fail('Loading timed out. Retry or choose another track.'), 25000);
    } else if (!loading) {
      clearTimeout(watchdog);
      watchdog = undefined;
    }
    if (web && clearKeys) {
      try { navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'; } catch {}
    }
    events.status(state);
  }
  function volume(value: number, muted: boolean) {
    level = Math.min(1, seconds(value));
    mute = muted;
    if (audio) { audio.volume = level; audio.muted = mute; }
    if (player) player.volume = mute ? 0 : level;
  }
  function startWeb(track: Recording, token: number) {
    const a = audio ??= new Audio();
    const url = assetURL(track.source);
    if (!url) throw Error('Missing recording');
    clearKeys = bindKeys(track, events);
    const update = () => {
      if (token !== generation) return;
      const loading = desired && (a.readyState < 3 || a.seeking);
      report(pendingPosition || a.currentTime, a.duration, !a.paused && !a.ended && !loading, loading);
    };
    const metadata = () => {
      if (token !== generation) return;
      if (pendingPosition && pendingPosition < a.duration) a.currentTime = pendingPosition;
      pendingPosition = 0;
      update();
    };
    const ended = () => { if (token === generation && a.ended) finish(); };
    const error = () => { if (token === generation && a.error) fail(); };
    const changes = ['playing', 'timeupdate', 'waiting', 'pause', 'seeked', 'durationchange', 'canplay'];
    for (const name of changes) a.addEventListener(name, update);
    a.addEventListener('loadedmetadata', metadata);
    a.addEventListener('ended', ended);
    a.addEventListener('error', error);
    cleanup = () => {
      for (const name of changes) a.removeEventListener(name, update);
      a.removeEventListener('loadedmetadata', metadata);
      a.removeEventListener('ended', ended);
      a.removeEventListener('error', error);
    };
    a.src = url;
    volume(level, mute);
    resume = () => {
      a.play().catch((err) => {
        if (token !== generation || !desired || err?.name === 'AbortError') return;
        fail(err?.name === 'NotAllowedError' ? 'Playback was blocked. Tap Retry to play.' : unavailable);
      });
    };
    if (desired) resume();
  }

  function startNative(track: Recording, token: number) {
    const p = player = createAudioPlayer(track.source, { updateInterval: 350 });
    volume(level, mute);
    let restoring = false;
    let preparing = typeof setAudioModeAsync === 'function' && typeof p.setActiveForLockScreen === 'function';
    let attachControls = false;
    const playWhenReady = () => {
      if (token !== generation || !desired || preparing || pendingPosition || restoring) return;
      try { p.play(); } catch { return fail(); }
      // No remote Play button while a bookmark is being restored or a
      // cancelled selection is still preparing the native audio session.
      if (token !== generation || !attachControls) return;
      attachControls = false;
      try {
        const live = !!track.radioMode;
        p.setActiveForLockScreen(true, {
          title: track.title, artist: track.artist, albumTitle: track.album,
        }, {
          isLiveStream: live, showSeekForward: !live, showSeekBackward: !live,
          showNextTrack: false, showPreviousTrack: false,
        });
      } catch { releaseMode(); }
    };
    const update = (s: AudioStatus) => {
      if (generation !== token) return;
      if (s.error || s.playbackState === 'failed') return fail();
      if (s.didJustFinish) return finish();
      // Native lock-screen Play talks directly to the decoder, even after
      // Pause was pressed inside XIFO.
      if (!desired && s.playing && !s.isBuffering && p.currentStatus.playing) desired = true;
      // Seek after the source is ready, before any sound, so a resumed episode
      // never plays its opening line while the saved position is loading.
      if (s.isLoaded && pendingPosition && !restoring) {
        const target = pendingPosition;
        pendingPosition = 0;
        if (!s.duration || target < s.duration) {
          restoring = true;
          p.seekTo(target).then(() => {
            if (token !== generation) return;
            restoring = false;
            if (desired) playWhenReady();
            // currentStatus can still describe the opening frame after seekTo
            // resolves. Do not replace a saved bookmark with that stale zero.
            else report(target, p.currentStatus.duration, false, false);
          }).catch(() => { if (token === generation) fail(); });
          return;
        }
        playWhenReady();
      }
      if (restoring) return;
      const loading = desired && (preparing || !s.isLoaded || s.isBuffering);
      report(pendingPosition || s.currentTime, s.duration, s.playing && !loading, loading);
    };
    const listener = p.addListener('playbackStatusUpdate', update);
    cleanup = () => listener.remove();
    resume = playWhenReady;
    if (preparing) {
      nativeMode ??= changeMode(true);
      nativeMode.then(enabled => {
        if (token !== generation) return;
        preparing = false;
        attachControls = enabled;
        playWhenReady();
      });
    }
    resume();
    if (token === generation) update(p.currentStatus);
  }

  function load(track: Recording, position = 0) {
    if (disposed) return;
    reset();
    const token = generation;
    if (track.source == null) return fail();
    desired = true;
    pendingPosition = seconds(position);
    report(pendingPosition, 0, false, true);
    try {
      if (!web) return startNative(track, token);
      if (releaseLock || !navigator.locks) return startWeb(track, token);
      // Coalesce rapid selections while acquiring ownership. Otherwise two local
      // requests can contend with each other before the first callback even runs.
      afterLock = () => startWeb(track, token);
      if (requesting) return;
      requesting = true;
      // Never wait for a different tab to close and unexpectedly begin playing later.
      navigator.locks.request('xifo.companion.vanasync.audio', { ifAvailable: true }, async lock => {
        requesting = false;
        const begin = afterLock;
        afterLock = undefined;
        if (!begin) return;
        if (!lock) return fail('VanaSync is open in another tab. Stop it there, then retry.');
        const held = new Promise<void>(resolve => { releaseLock = resolve; });
        try { begin(); } catch { fail(); }
        await held;
      }).catch(() => {
        requesting = false;
        if (afterLock) fail();
      });
    } catch {
      requesting = false;
      if (token === generation) fail();
    }
  }
  function onPageHide() {
    if (!resume && !desired && !afterLock) return;
    events.action('stop');
    stop();
  }
  if (web && typeof window !== 'undefined') window.addEventListener('pagehide', onPageHide);
  return {
    load, volume, stop,
    play() {
      if (disposed) return;
      desired = true;
      if (finishedWhilePaused) return finish();
      // Re-arm the loading timeout and Pause control even before a pending
      // Web Lock, browser play promise or native seek resolves.
      report(state.position, state.duration, false, true);
      try { resume?.(); } catch { fail(); }
    },
    pause() {
      desired = false;
      try { audio?.pause(); player?.pause(); } catch { return fail(); }
      report(state.position, state.duration, false, false);
    },
    seek(value) {
      const token = generation;
      const to = Math.min(seconds(value), state.duration || Infinity);
      finishedWhilePaused = false;
      try {
        if (player?.isLoaded) {
          player.seekTo(to).catch(() => { if (token === generation) fail(); });
        } else if (audio?.readyState) {
          audio.currentTime = to;
        } else {
          pendingPosition = to;
        }
      } catch { fail(); }
    },
    dispose() {
      disposed = true;
      stop();
      audio = undefined;
      if (web && typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide);
    },
  };
}
