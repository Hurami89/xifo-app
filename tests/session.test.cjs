// Run from the XIFO repository with node tests/session.test.cjs after npm ci.
// Real catalog and Session, synthetic clock/decoder. Does not read media or user data.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const root = path.resolve(process.argv[2] || '.');
const ts = require(require.resolve('typescript', { paths: [root] }));
let clock = 100000;
function compile(moduleName) {
  const src = path.join(root, 'src/vanasync', moduleName + '.ts');
  const js = ts.transpileModule(fs.readFileSync(src, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  const resolve = id => {
    if (/\.(mp3|jpg|png|webp)$/.test(id)) return id;
    if (id === './gilded') return compile('gilded');
    throw Error('Unexpected module ' + id);
  };
  new Function('exports', 'require', 'Date', js)(exports, resolve, { now: () => clock });
  return exports;
}
const { Session } = compile('session');
const { catalog, songs, spots, episodes, albums } = compile('catalog');
const allRows = albums[0].tracks.map(t => t.id);
// (2026-12-23) the Radio pool: the game's own music (G001-G005) is in the catalog but never in Radio
const playable = songs.filter(t => t.source && t.radio).map(t => t.id);
const episode = episodes[0].id;
const previews = ['A005-11', 'A005-12'];

function setup(prefs = null, extra = [], reserve = () => {}) {
  let events, saved, position = 0, duration = 0;
  const calls = [], loops = [], loads = [];
  function tick(to, total = 210, playing = true) {
    position = to;
    duration = total;
    events.status({ position, duration, playing, loading: false });
  }
  const player = new Session([...catalog, ...extra], handlers => {
    events = handlers;
    return {
      load(t, at) {
        assert.ok(t.source, 'previews must not reach decoder');
        loads.push([t.id, at]);
        calls.push('load');
        position = at;
        duration = 0;
        events.status({ position, duration, playing: false, loading: true });
      },
      volume(v, muted) { calls.push([v, muted]); },
      pause() { calls.push('pause'); tick(position, duration, false); },
      play() { calls.push('play'); tick(position, duration); },
      seek(to) { calls.push(['seek', to]); tick(to, duration); },
      stop() { calls.push('stop'); },
      dispose() { calls.push('dispose'); },
    };
  }, p => { saved = structuredClone(p); }, quiet => { loops.push(quiet); reserve(quiet); });
  player.restore(prefs);
  function finish(seconds = 210) {
    tick(0, seconds);
    clock += seconds * 1000;
    tick(seconds, seconds);
    events.ended();
  }
  return { player, events, loads, loops, calls, tick, finish, saved: () => saved };
}

// (2026-12-25) thirteen with Vana After Hours (A007): 14 more songs, all of them Radio songs
// (2026-12-26) fourteen with The Dunes (A008): 6 more Radio songs; Battle Themes gained 4 tracks, none of them in Radio
// (2026-12-27) fifteen with Boss Chronicles Vol. 01 (A009): 4 more songs, never in Radio
// (2026-12-30) sixteen with Before the World Awoke (A010): 5 more songs, in Radio too
// (2027-01-01) seventeen with ÆTHERIS (A011): its first hymn, in Radio too
test('Seventeen collections, one shared Radio identity per song, and retired previews remain inert', () => {
  const { player: s, loads } = setup(null, previews.map(id => ({ ...songs[0], id, source: null })));
  assert.equal(albums.length, 17);
  assert.equal(songs.length, 120);
  assert.equal(playable.length, 88);
  assert.equal(new Set(playable).size, 88);
  assert.equal(new Set(allRows).size, 12);
  assert.deepEqual(s.pool, playable);
  assert.equal(s.tracks.size, songs.length + spots.length + episodes.length);
  for (const id of previews) {
    s.edit('playlist', id);
    s.edit('favorites', id);
    s.start('Album', [id]);
  }
  assert.deepEqual(s.prefs.playlist, []);
  assert.deepEqual(s.prefs.favorites, []);
  assert.equal(loads.length, 0);
});

test('NØX plays in track order, stops after 灯火 (EVERLIGHT), and preserves listener choices', () => {
  const nox = albums.find(a => a.info.albumId === 'A005');       // (2026-12-24) the LP is A005 (was A006)
  const ids = nox.tracks.map(t => t.id);
  const { player: s, loads, finish } = setup({favorites:[ids[0]], playlist:[ids[1],ids[0]], exclude:[ids[0]], history:[ids[0]]});
  assert.deepEqual(s.prefs.favorites, [ids[0]]);
  assert.deepEqual(s.prefs.playlist, [ids[1],ids[0]]);
  assert.deepEqual(s.prefs.history, [ids[0]]);
  assert.deepEqual(s.pool.filter(id => ids.includes(id)), ids.slice(1));
  assert.equal(nox.info.artist, 'NØX');
  assert.equal(nox.info.album, 'また、ヴァナ・ディールで。｜See You Again in Vana’diel');
  // (2026-12-26, J's Title and Artist Consistency handoff) 03, 06 and 07 carry their Japanese titles
  assert.deepEqual(nox.tracks.map(t => t.title), [
    'HELLO, FOREVER!', 'おはよう、世界！ (Good Morning, World!)', '心をつないで (LINK//HEART)',
    '君と歩いた道 (The Road We Walked Together)', '風を追いかけて (CHASE THE WIND!)', 'クリスタルライン (CRYSTAL LINE)',
    '虚ろな鏡 (EMPTY MIRROR)', '灯火 (EVERLIGHT)',
  ]);
  assert.ok(nox.tracks.every(t => t.aliases.includes('NOX')));              // the older credit of 01-04 still finds them
  // (2026-12-23) every song shows the album's one cover
  assert.ok(nox.tracks.every(t => t.art === nox.info.art));
  s.start('Album', ids);
  for (const no of [1,2,3,4,5,6,7,8]) {
    assert.equal(s.current.no, no);
    assert.equal(s.current.artist, 'NØX');                                     // (2026-12-26) all eight; NOX is an alias
    finish();
  }
  assert.deepEqual(loads.map(item => item[0]), ids);
  assert.equal(s.active, false);
});

test('Gilded Empire advances across all act transitions, stops after track 12, then replays from 01', () => {
  const { player: s, loads, finish, loops } = setup();
  s.start('Album', allRows);
  for (let i = 1; i <= 12; i++) {
    assert.equal(s.current.no, i);
    assert.equal(s.current.act, ['I', 'II', 'III', 'IV'][Math.floor((i-1)/3)]);
    if (i === 7) assert.equal(s.current.title, 'Beneath the Gold');
    if (i === 10) assert.equal(s.current.title + ' | ' + s.current.artist, 'Divine Machinery | CANDESCENCE');
    finish();
  }
  assert.deepEqual(loads.map(item => item[0]), allRows);
  assert.equal(s.active, false);
  assert.equal(loops.at(-1), false);
  s.toggle();
  assert.equal(s.current.no, 1);
  assert.equal(loads.length, 13);
});

test('shuffle preserves selected track, uses every recording once and avoids repeats on wrap', () => {
  const { player: s, finish, loads, saved } = setup({ shuffle: true, repeat: true });
  s.start('Album', allRows, 5);
  assert.equal(s.current.no, 6);
  for (let i = 0; i < 2 * allRows.length; i++) finish();
  const ids = loads.map(x => x[0]);
  for (const i of [0, allRows.length]) {
    assert.deepEqual(new Set(ids.slice(i, i+allRows.length)), new Set(allRows));
    assert.notEqual(ids[i+allRows.length-1], ids[i+allRows.length]);
  }
  const id = s.current.id;
  s.configure({ shuffle: false });
  assert.equal(s.current.id, id);
  assert.equal(s.cursor, allRows.indexOf(id));
  assert.deepEqual(s.queue, allRows);
  assert.equal(loads.length, 2 * allRows.length + 1);
  assert.equal(saved().repeat, true);
});

test('multiple subscribers observe one decoder, one media-key command and app-local volume', () => {
  const { player: s, tick, loads, calls, events, loops, saved } = setup();
  let mini = 0, full = 0;
  const off = s.subscribe(() => { mini++; });
  const close = s.subscribe(() => { full++; });
  s.start('Radio');
  tick(17);
  events.action('pause');
  assert.equal(s.active, false);
  events.action('play');
  assert.equal(s.active, true);
  assert.equal(s.status.position, 17);
  assert.equal(mini, full);
  close();
  s.volume(0.478, true);
  assert.deepEqual(calls.at(-1), [0.48, true]);
  events.action('next');
  assert.equal(loads.length, 2);
  assert.ok(mini > full);
  assert.equal(s.canPrev, true);
  events.action('previous');
  assert.equal(loads.length, 3);
  assert.equal(loads[2][0], loads[0][0]);
  events.action('stop');
  assert.equal(s.mode, null);
  assert.equal(loops.at(-1), false);
  off();
  const restored = setup(saved());
  assert.deepEqual(restored.calls[0], [0.48, true]);
  assert.equal(restored.player.active, false);
  assert.equal(restored.loads.length, 0);
});

test('Radio excludes no-Radio songs, hides previews and skips listener exclusions in both directions', () => {
  const privateSong = { ...songs[0], id: 'album-only', radio: false };
  const { player: s, tick, calls } = setup({ history: [playable[0]], exclude: [playable[1]] }, [privateSong]);
  s.start('Radio');
  assert.notEqual(s.current.id, playable[0]);
  assert.equal(s.pool.length, playable.length - 1);
  assert.equal(s.queue.includes(playable[1]), false);
  assert.equal(s.queue.includes(privateSong.id), false);
  const original = s.current.id;
  tick(0); tick(15); tick(30);
  assert.deepEqual(s.prefs.history, [playable[0], original]);
  s.seek(60);
  assert.equal(calls.at(-1), 'load');
  const future = s.queue[1];
  s.edit('exclude', future);
  assert.equal(s.queue.includes(future), false);
  s.next();
  s.edit('exclude', original);
  assert.equal(s.canPrev, false);
  for (const id of s.pool) s.edit('exclude', id);
  assert.equal(s.canNext, false);
  s.next(true);
  assert.equal(s.mode, null);
});

test('Radio requires both natural completions and listening time, then rotates spots without replacement', () => {
  const { player: s, finish, tick, events } = setup();
  assert.equal(s.prefs.minSongs, 8);
  assert.equal(s.prefs.minMinutes, 25);
  s.start('Radio');
  for (let i = 0; i < 8; i++) {
    tick(0); tick(200); s.next();
  }
  assert.equal(s.current.role, 'song');
  for (let i = 0; i < 8; i++) finish(100);
  assert.equal(s.current.role, 'song');
  for (let i = 0; i < 7; i++) finish(100);
  assert.equal(s.current.role, 'spot');
  const cycle = [s.current.id];
  assert.equal(s.canPrev, false);
  events.ended();
  assert.equal(s.current.role, 'song');
  for (let n = 1; n <= spots.length; n++) {
    for (let i = 1; i <= 7; i++) {
      finish(240);
      assert.equal(s.current.role, 'song');
    }
    finish(240);
    assert.equal(s.current.role, 'spot');
    cycle.push(s.current.id);
    events.ended();
    assert.equal(s.current.role, 'song');
  }
  assert.equal(new Set(cycle.slice(0, spots.length)).size, spots.length);
  assert.notEqual(cycle.at(-1), cycle.at(-2));
  assert.equal(s.prefs.history.length, 50);
  assert.ok(s.prefs.history.every(id => playable.includes(id)));
});

test('Radio never replays an excluded item when rewinding across history and advancing again', () => {
  const { player: s, finish, loads } = setup({ commercials: false });
  s.start('Radio');
  const [first, second, third, fourth] = s.queue;
  finish();
  assert.equal(s.current.id, second);
  s.edit('exclude', second);
  s.previous();
  assert.equal(s.current.id, first);
  s.next();
  assert.equal(s.current.id, third);
  s.edit('exclude', third);
  s.jump(0);
  assert.equal(s.current.id, first);
  finish();
  assert.equal(s.current.id, fourth);
  assert.equal(loads.filter(([id]) => id === second || id === third).length, 2);
});

test('disabled commercials never play, and a broken spot yields to music without a retry loop', () => {
  const { player: s, finish, events, loads } = setup({ commercials: false, minSongs: 3, minMinutes: 5 });
  s.start('Radio');
  for (let i = 0; i < 15; i++) finish();
  assert.ok(loads.every(([id]) => playable.includes(id)));
  s.configure({ commercials: true });
  for (let i = 0; i < 3; i++) finish();
  assert.equal(s.current.role, 'spot');
  const bad = s.current.id;
  events.error('missing ad');
  assert.equal(s.current.role, 'song');
  assert.equal(s.error, '');
  const before = loads.length;
  for (let i = 0; i < 30; i++) finish();
  assert.ok(loads.slice(before).every(([id]) => id !== bad));
});

test('episode progress survives source changes and restart, one-episode boundaries and no ad or album flags', () => {
  const first = setup({ commercials: true, minSongs: 3, minMinutes: 5, shuffle: true, repeat: true });
  const s = first.player;
  s.start('Podcasts', [episode, ...playable, spots[0].id]);
  assert.equal(s.canNext, false);
  assert.equal(s.canPrev, false);
  first.tick(0, 202);
  s.seek(63.8);
  s.start('Album', allRows);
  assert.equal(first.saved().progress[episode], 63);
  const second = setup(first.saved());
  second.player.start('Podcasts', [episode]);
  assert.deepEqual(second.loads, [[episode, 63]]);
  second.finish(202);
  assert.equal(second.player.active, false);
  assert.equal(second.saved().progress[episode], undefined);
  assert.equal(second.loads.length, 1);
  assert.equal(second.saved().commercials, true);
});

test('synthetic second episode keeps independent bookmarks and uses episode order', () => {
  const other = { ...episodes[0], id: 'fixture-episode-two', no: 2 };
  const { player: s, tick, loads, finish } = setup({ repeat: true, shuffle: true }, [other]);
  s.start('Podcasts', [episode, other.id]);
  tick(22);
  s.next();
  tick(39);
  s.previous();
  assert.deepEqual(loads.at(-1), [episode, 22]);
  finish();
  assert.deepEqual(loads.at(-1), [other.id, 39]);
  finish();
  assert.equal(s.active, false);
  assert.equal(s.prefs.commercials, true);
  assert.deepEqual(s.prefs.progress, {});
});

test('failure retains item and position for retry, releases game loops, then disposes cleanly', () => {
  const { player: s, events, tick, calls, loads, loops } = setup();
  s.start('Album', allRows, 6);
  tick(17);
  events.error('Test interruption');
  assert.equal(s.active, false);
  assert.equal(s.error, 'Test interruption');
  assert.equal(loops.at(-1), false);
  s.toggle();
  assert.deepEqual(loads.at(-1), [playable[6], 17]);
  assert.equal(s.error, '');
  assert.equal(loops.at(-1), true);
  s.dispose();
  assert.equal(calls.at(-1), 'dispose');
  assert.equal(loops.at(-1), false);
});

test('saved playlist preserves intentional repeats, filters invalid entries and reopens idle', () => {
  const { player: s, saved } = setup({ volume: 2, favorites: [episode, 'ghost', ...previews] });
  assert.deepEqual(s.prefs.favorites, []);
  assert.equal(s.prefs.volume, 1);
  s.edit('playlist', playable[1]);
  s.edit('playlist', playable[1]);
  s.edit('playlist', playable[2]);
  s.edit('favorites', playable[0]);
  const fresh = setup(saved());
  const t = fresh.player;
  assert.equal(t.mode, null);
  assert.equal(fresh.loads.length, 0);
  assert.deepEqual(t.prefs.favorites, [playable[0]]);
  assert.deepEqual(t.prefs.playlist, [playable[1],playable[1],playable[2]]);
  t.start('Playlist', t.prefs.playlist);
  t.edit('playlist', playable[1], 0);
  assert.equal(t.queue.length, 3);
  assert.equal(t.prefs.playlist.length, 2);
});

test('insert next, reorder the personal list and reopen a saved music queue without autoplay', () => {
  const {player:s,loads,saved} = setup();
  s.edit('playlist',playable[3]);
  s.edit('playlist',playable[5]);
  s.moveUp(1);
  assert.deepEqual(s.prefs.playlist, [playable[5],playable[3]]);
  s.start('Playlist', s.prefs.playlist);
  s.playNext(previews[0]); s.playNext(playable[6]);
  assert.equal(loads.length,1);
  assert.deepEqual(s.queue,[playable[5],playable[6],playable[3]]);
  s.next();s.stop();
  const {player:t,loads:restored} = setup(saved());
  assert.equal(restored.length,0);
  t.start('Playlist',t.prefs.lastQueue,t.prefs.lastIndex,true);
  assert.equal(t.current.id,playable[6]);
});
test('Radio Previous skips a recording that never loaded', () => {
  const {player:s,events,tick} = setup();
  s.start('Radio');tick(5);
  const first=s.current.id;
  s.next();events.error('Unavailable');
  s.next();tick(10);s.previous();
  assert.equal(s.current.id,first);
});

test('an idle second view never overwrites the active listener’s newer preferences', () => {
  const {player:s,saved} = setup({volume:0.3});
  s.flush();
  s.dispose();
  assert.equal(saved(),undefined);
});

test('a rejected decoder or tab request does not replace another listener’s saved queue', () => {
  const {player:s,events,saved} = setup({lastQueue:[playable[0]]});
  s.start('Album',playable,4);
  events.error('VanaSync is open in another tab');
  s.stop();
  assert.equal(saved(),undefined);
  assert.deepEqual(s.prefs.lastQueue,[playable[0]]);
});

test('disabling station spots while paused leaves the next song waiting for Play', () => {
  const {player:s,finish,loads,tick} = setup({commercials:true,minSongs:3,minMinutes:5});
  s.start('Radio');
  const nextSong=s.queue[3];
  for (let i=0;i<3;i++) finish();
  assert.equal(s.current.role,'spot');
  tick(1,20);
  s.toggle();
  s.configure({commercials:false});
  assert.equal(s.current.id,nextSong);
  assert.equal(s.active,false);
  assert.equal(loads.length,4);
  s.toggle();
  assert.deepEqual(loads.at(-1),[nextSong,0]);
});

test('one radio session preempts tool BGM through pause, navigation and backgrounding until Stop', async () => {
  const js=ts.transpileModule(fs.readFileSync(path.join(root,'src/sfx.ts'),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const loops=new Set();
  let setState;
  const deps={
    react:{},
    'react-native':{ AppState:{addEventListener(_,fn){setState=fn;}} },
    './store':{ getJSON:async (_,value)=>value, setJSON(){} },
    'expo-audio':{ createAudioPlayer(name){ return {
      play(){loops.add(name);}, pause(){loops.delete(name);}
    };} }
  };
  const api={};
  new Function('exports','require',js)(api,id=>deps[id]??id);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loops.size,0);
  const {player:s,loads,finish,tick}=setup(null,[],api.reserveMusic);
  api.music('ventures');
  assert.equal(loops.size,1);
  s.start('Radio');
  assert.equal(loops.size,0);
  api.music(null); // Craftzilla
  finish();
  tick(9);
  s.toggle();
  api.music('fishing');
  setState('background');
  setState('active');
  assert.equal(loops.size,0);
  s.toggle();
  assert.equal(s.status.position,9);
  assert.equal(loads.length,2);
  assert.equal(loops.size,0);
  setState('background');
  s.stop();
  assert.equal(loops.size,0);
  setState('active');
  assert.deepEqual([...loops],['../assets/sounds/bgm/just_one_more_byte.mp3']);
  s.dispose();
});
