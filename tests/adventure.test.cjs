// Exercise the real sound toggles with in-memory settings and silent players.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const file = path.resolve(__dirname, '../src/sfx.ts');
const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;
const flush = () => new Promise(resolve => setImmediate(resolve));

function load(saved) {
  const api = {}, playing = new Set();
  const mocks = {
    react: {useSyncExternalStore: (_, get) => get()},
    'react-native': {AppState: {addEventListener() {}}},
    'expo-audio': {createAudioPlayer: key => ({
      play: () => playing.add(key), pause: () => playing.delete(key), seekTo() {},
    })},
    './store': {
      getJSON: async (key, fallback) => saved[key] ?? fallback,
      setJSON: async (key, value) => { saved[key] = value; },
    },
  };
  new Function('exports','require',js)(api, id => mocks[id] ?? id);
  return {api, playing};
}

test('Muting persists independently and restores each sound mix after restarting', async () => {
  for (const [fx,music] of [[true,true],[true,false],[false,true]]) {
    const saved = {'sound.fx':fx,'sound.music':music};
    const {api,playing} = load(saved);
    api.music('ventures');
    assert.equal(playing.size, 0);
    await flush();
    assert.equal(playing.size, Number(music));
    api.toggleMute();
    api.sfx('select');
    await flush();
    assert.equal(playing.size, 0);
    assert.deepEqual(saved, {'sound.fx':fx,'sound.music':music,'sound.muted':true});
    const restarted = load(saved);
    await flush();
    restarted.api.music('ventures');
    assert.equal(restarted.playing.size, 0);
    restarted.api.toggleMute();
    restarted.api.sfx('select');
    await flush();
    assert.equal(restarted.playing.size, Number(fx)+Number(music));
    assert.equal(saved['sound.muted'], false);
  }
});

test('An early tap waits for saved preferences and changing a switch ends temporary mute', async () => {
  const saved = {'sound.fx':true,'sound.music':false};
  const {api} = load(saved);
  api.toggleMute();
  await flush();
  assert.deepEqual(api.useSound(), {fx:true, music:false, muted:true, ready:true});
  api.setFx(false);
  assert.equal(api.useSound().muted,false);
  api.toggleMute();
  assert.equal(api.useSound().fx,true);
  assert.equal(api.useSound().music,false);
  api.toggleMute();
  api.setMusic(true);
  await flush();
  assert.deepEqual(saved, {'sound.fx':true,'sound.music':true,'sound.muted':false});
});
