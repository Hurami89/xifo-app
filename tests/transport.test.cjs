// node transport.test.cjs <XIFO source root with npm dependencies>
// Runs the actual transport with fakes, never a live audio device.
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const root = path.resolve(process.argv[2] || '.');
const ts = require(require.resolve('typescript', { paths: [root] }));
const src = process.argv[3] || path.join(root, 'src/vanasync/transport.ts');
const js = ts.transpileModule(fs.readFileSync(src, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const tick = () => new Promise(resolve => setImmediate(resolve));
const a = { source: 8, title: 'One', artist: 'Composer' };
const b = { source: 9, title: 'Two', artist: 'Band' };

function environment(OS = 'web') {
  const decoders = [], keys = {}, window = new EventTarget(), modes = [];
  let busy = false;
  class Audio extends EventTarget {
    constructor() { super(); this.load(); decoders.push(this); }
    load() {
      Object.assign(this, { currentTime: 0, duration: NaN, readyState: 0, ended: false, paused: true, error: null });
    }
    removeAttribute(k) { delete this[k]; }
    send(type) { this.dispatchEvent(new Event(type)); }
    async play() {
      this.paused = false;
      this.duration = 100;
      this.readyState = 4;
      this.send('loadedmetadata');
      this.send('playing');
    }
    pause() { this.paused = true; this.send('pause'); }
  }
  const createAudioPlayer = (source) => {
    const player = {
      source, isLoaded: false, removed: false, calls: [],
      currentStatus: { isLoaded: false, playing: false, currentTime: 0, duration: 0 },
      addListener(key, f) { this.listener = f; return { remove() {} }; },
      send(change) {
        Object.assign(this.currentStatus, change);
        this.isLoaded = this.currentStatus.isLoaded;
        this.listener(this.currentStatus);
      },
      pause() { this.calls.push('pause'); },
      play() { this.calls.push('play'); },
      async seekTo(to) { this.calls.push('seek:' + to); },
      setActiveForLockScreen(active,metadata,options) { this.lock = {active,metadata,options}; },
      clearLockScreenControls() { this.lock = null; },
      remove() { this.removed = true; },
    };
    decoders.push(player);
    return player;
  };
  const deps = {
    'react-native': { Platform: { OS } },
    'expo-asset': { Asset: { fromModule: id => ({ uri: '/app/assets/' + id + '.mp3' }) } },
    'expo-audio': { createAudioPlayer, async setAudioModeAsync(mode) { modes.push(mode); } },
  };
  const exports = {};
  vm.runInNewContext(js, {
    setTimeout, clearTimeout, exports, require: key => deps[key], Audio, window,
    MediaMetadata: class {},
    navigator: {
      mediaSession: { setActionHandler(key, fn) { keys[key] = fn; } },
      locks: {
        async request(name, opts, fn) {
          assert.equal(opts.ifAvailable, true);
          await tick();
          if (busy) return fn(null);
          busy = true;
          try { await fn({ name }); } finally { busy = false; }
        },
      },
    },
  });
  function open() {
    const log = { statuses: [], errors: [], ends: 0, actions: [] };
    const session = exports.createTransport({
      status: s => log.statuses.push(s), error: s => log.errors.push(s),
      ended: () => { log.ends++; log.advance?.(); },
      action: (name, value) => log.actions.push([name, value]),
    });
    return { session, log };
  }
  return { decoders, keys, open, window, modes, audioAPI:deps['expo-audio'] };
}

test('web keeps one decoder across repeats, applies volume, seek and mute, and removes keys', async () => {
  const { decoders, keys, open } = environment();
  const { session, log } = open();
  session.volume(0.41, true);
  session.load(a, 29);
  await tick();
  const player = decoders[0];
  assert.equal(player.src, '/app/assets/8.mp3');
  assert.equal(player.volume, 0.41);
  assert.equal(player.muted, true);
  assert.equal(log.statuses.at(-1).position, 29);
  session.pause();
  assert.equal(log.statuses.at(-1).playing, false);
  session.play();
  session.seek(51);
  player.send('timeupdate');
  assert.equal(log.statuses.at(-1).position, 51);
  keys.nexttrack();
  keys.seekto({ seekTime: 12 });
  assert.deepEqual(log.actions, [['next', undefined], ['seek', 12]]);
  log.advance = () => session.load(b);
  player.ended = true;
  player.send('ended');
  player.send('ended');
  assert.equal(log.ends, 1);
  assert.equal(decoders.length, 1);
  assert.equal(player.src, '/app/assets/9.mp3');
  session.dispose();
  assert.equal(player.paused, true);
  assert.equal(player.src, undefined);
  assert.equal(keys.nexttrack, null);
});

test('web stops stale loads, reports missing audio, and permits explicit retry', async () => {
  const { decoders, open } = environment();
  const { session, log } = open();
  session.load(a);
  session.load(b);
  await tick();
  await tick();
  assert.equal(decoders.length, 1);
  const player = decoders[0];
  assert.equal(player.src, '/app/assets/9.mp3');
  player.error = { code: 4 };
  player.send('error');
  assert.equal(log.errors.length, 1);
  assert.equal(player.paused, true);
  session.load(a);
  await tick();
  assert.equal(player.paused, false);
  session.dispose();
});

test('web lock excludes a second app tab, including while paused, until Stop', async () => {
  const { decoders, open } = environment();
  const first = open(), second = open();
  first.session.load(a);
  await tick();
  first.session.pause();
  second.session.load(b);
  await tick();
  assert.match(second.log.errors[0], /another tab/);
  assert.equal(decoders.length, 1);
  first.session.stop();
  await tick();
  assert.equal(decoders.length, 1);
  second.session.load(b);
  await tick();
  assert.equal(decoders[1].paused, false);
  first.session.dispose();
  second.session.dispose();
});

test('native seeks before sound, ignores late events and emits one end per recording', async () => {
  const { decoders, open } = environment('android');
  const { session, log } = open();
  session.load(a, 23);
  const player = decoders[0];
  assert.deepEqual(player.calls, []);
  player.send({ isLoaded: true, duration: 100 });
  await tick();
  assert.deepEqual(player.calls, ['seek:23', 'play']);
  player.send({ playing: true, currentTime: 23 });
  assert.equal(log.statuses.at(-1).playing, true);
  session.volume(0.39, true);
  assert.equal(player.volume, 0);
  session.volume(0.39, false);
  assert.equal(player.volume, 0.39);
  session.load(b);
  assert.equal(player.removed, true);
  player.send({ didJustFinish: true });
  assert.equal(log.ends, 0);
  decoders[1].send({ didJustFinish: true });
  decoders[1].send({ didJustFinish: true });
  assert.equal(log.ends, 1);
  session.dispose();
});

test('native pause during episode restore prevents late playback and errors omit internal paths', async () => {
  const { decoders, open } = environment('ios');
  const { session, log } = open();
  session.load(b, 37);
  const player = decoders[0];
  player.send({ isLoaded: true, duration: 100 });
  session.pause();
  await tick();
  assert.deepEqual(player.calls, ['seek:37', 'pause']);
  assert.equal(log.statuses.at(-1).position, 37, 'a stale decoder sample must not erase a resume point');
  assert.equal(log.statuses.at(-1).loading, false);
  session.play();
  assert.equal(player.calls.at(-1), 'play');
  player.send({ error: 'broken local path' });
  assert.equal(log.errors.length, 1);
  assert.doesNotMatch(log.errors[0], /path/);
  assert.equal(player.removed, true);
  session.dispose();
});

test('pause and resume while the web lock is pending keeps the loading control live', async () => {
  const { decoders, open } = environment();
  const { session, log } = open();
  session.load(a);
  session.pause();
  session.play();
  assert.equal(log.statuses.at(-1).loading, true);
  session.pause();
  await tick();
  assert.equal(decoders[0].paused, true);
  session.dispose();
});

test('page exit releases a paused pending web request before another tab starts', async () => {
  const { decoders, open, window } = environment();
  const first = open();
  first.session.load(a);
  first.session.pause();
  window.dispatchEvent(new Event('pagehide'));
  const second = open();
  second.session.load(b);
  await tick();
  assert.equal(first.log.actions[0]?.[0], 'stop');
  assert.equal(decoders.length, 1);
  assert.equal(decoders[0].src, '/app/assets/9.mp3');
  assert.equal(second.log.errors.length, 0);
  first.session.dispose();
  second.session.dispose();
});

test('late completion while paused does not advance until playback is requested', () => {
  const {decoders,open} = environment('android');
  const {session,log} = open();
  session.load(a);
  decoders[0].send({isLoaded:true,duration:80,playing:true,currentTime:79.95});
  session.pause();
  decoders[0].send({didJustFinish:true,playing:false,currentTime:80});
  assert.equal(log.ends, 0);
  session.play();
  assert.equal(log.ends, 1);
  session.dispose();
});

test('native lock screen follows the selected track, supports Pause and restores foreground audio on Stop', async () => {
  const {decoders,open,modes}=environment('android');
  const {session,log}=open();
  await tick();
  assert.equal(modes.length,0);
  session.load({...a,album:'Record',radioMode:true});
  await tick();
  const first=decoders[0];
  assert.equal(modes.length,1);
  assert.equal(modes[0].interruptionMode,'doNotMix');
  assert.equal(modes[0].shouldPlayInBackground,true);
  assert.equal(modes[0].allowsRecording,false);
  assert.equal(modes[0].allowsBackgroundRecording,false);
  assert.equal(first.lock.active,true);
  assert.equal(first.lock.metadata.title,'One');
  assert.equal(first.lock.metadata.albumTitle,'Record');
  assert.equal(first.lock.options.isLiveStream,true);
  assert.equal(first.lock.options.showSeekForward,false);
  first.send({isLoaded:true,playing:true,currentTime:12,duration:120});
  session.pause();
  first.send({playing:false});
  assert.equal(log.statuses.at(-1).playing,false);
  first.send({playing:true}); // OS transport resumes directly
  assert.equal(log.statuses.at(-1).playing,true);
  log.advance=()=>session.load(b);
  first.send({didJustFinish:true});
  await tick();
  assert.equal(log.ends,1);
  assert.equal(first.lock,null);
  assert.equal(modes.length,1,'no mode swap on queue advance');
  const second=decoders[1];
  assert.equal(second.lock.options.isLiveStream,false);
  assert.equal(second.lock.options.showSeekBackward,true);
  assert.equal(second.lock.options.showNextTrack,false);
  assert.equal(second.lock.metadata.title,'Two');
  session.stop();
  await tick();
  assert.equal(second.lock,null);
  assert.equal(second.removed,true);
  assert.equal(modes.length,2);
  assert.equal(modes[1].shouldPlayInBackground,false);
  assert.equal(modes[1].interruptionMode,'mixWithOthers');
  session.dispose();
});

test('native error or disposal clears media controls and never resumes a superseded player', async () => {
  const {decoders,open,modes}=environment('ios');
  const {session,log}=open();
  session.load(a);
  session.load(b);
  await tick();
  assert.deepEqual(decoders[0].calls,['pause']);
  assert.equal(decoders[0].lock,null);
  assert.equal(decoders[1].lock.metadata.artist,'Band');
  decoders[1].send({error:'unsupported'});
  await tick();
  assert.equal(log.errors.length,1);
  assert.equal(decoders[1].lock,null);
  assert.equal(modes.at(-1).shouldPlayInBackground,false);
  session.load(a);
  await tick();
  session.dispose();
  await tick();
  assert.equal(decoders[2].lock,null);
  assert.equal(modes.at(-1).playsInSilentMode,false);
  assert.equal(modes.at(-1).shouldPlayInBackground,false);
});

test('unavailable native lock screen falls back to foreground playback without requesting permission', async () => {
  const {decoders,open,modes,audioAPI}=environment('android');
  const {session,log}=open();
  audioAPI.setAudioModeAsync=async () => { throw new Error('unsupported'); };
  session.load(a);
  await tick();
  assert.deepEqual(decoders[0].calls,['play']);
  assert.ok(!decoders[0].lock);
  assert.equal(log.errors.length,0);
  assert.deepEqual(modes,[]);
  session.dispose();
});
