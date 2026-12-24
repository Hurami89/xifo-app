// Offline album catalog checks. Compile the same TS and resolve the actual packaged files.
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict'), { test } = require('node:test');
const folder = path.resolve(__dirname, '../src/vanasync');
const media = path.resolve(__dirname, '../assets/vanasync');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function moduleFor(name) {
  const js = ts.transpileModule(fs.readFileSync(path.join(folder, name + '.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const result = {};
  new Function('require','exports',js)(id => {
    if (id === './gilded') return moduleFor('gilded');
    const filename = path.resolve(folder, id);
    assert.ok(filename.startsWith(media + path.sep) && fs.statSync(filename).isFile(), id);
    return filename;
  }, result);
  return result;
}
const {albums, songs, episodes, spots, catalog} = moduleFor('catalog');
const {Session} = moduleFor('session');
const rows = Object.fromEntries(albums.map(a => [a.info.albumId, a.tracks]));

// (2026-12-23) 07-08 complete A006; Holiday Specials (A007) holds the Starlight song that was A004's only one, so
// A004 is not listed; G001-G005 are the game's own music, to browse and play but never in Radio.
test('Every collection has one cover that all its tracks show, and ordered track numbers', () => {
  assert.deepEqual(Object.fromEntries(albums.map(a => [a.info.albumId, a.tracks.length])),
    {A001:12, A002:10, A003:8, A007:1, A005:12, A006:8, L001:11, G001:19, G002:1, G003:1, G004:1, G005:2});
  assert.equal(new Set(albums.map(a => a.info.art)).size, 12);
  for (const {info,tracks} of albums) {
    assert.ok(info.art && fs.statSync(info.art).size > 0);
    // the cover is the collection's own file; only A001 and L001 keep the pictures they always had
    const kept = ['A001','L001'].includes(info.albumId);
    assert.equal(info.art, path.join(media, info.albumId, kept ? 'cover.jpg' : 'cover.webp'));
    tracks.forEach((song,i) => {
      assert.equal(song.albumId, info.albumId);
      assert.equal(song.no, i+1);
      assert.equal(song.art, info.art, song.title);
      assert.ok(song.artist && song.title);
      assert.equal(song.radio, !info.albumId.startsWith('G'), song.title);
    });
  }
  // the podcast and the station promos show their collection's cover too
  assert.ok(episodes.every(t => t.art === path.join(media, 'P001', 'cover.webp')));
  assert.ok(spots.every(t => t.art === path.join(media, 'G006', 'cover.webp')));
  for (const id of ['A002','A003','A004','A005','A006','A007','P001','G001','G002','G003','G004','G005','G006']) {
    const bytes = fs.readFileSync(path.join(media, id, 'cover.webp'));
    assert.equal(bytes.subarray(0,4).toString('latin1') + bytes.subarray(8,12).toString('latin1'), 'RIFFWEBP', id);
    assert.ok(bytes.length < 600000, id);
  }
  const starlight = rows.A007[0];
  assert.deepEqual([starlight.id, starlight.title, starlight.album], ['e50fabfc73c43daa5fd49030cb49f165', 'A Starlight to Remember', 'Holiday Specials']);
  assert.equal(starlight.source, path.join(media, 'A004', '01.mp3'));
  assert.deepEqual(rows.A006.slice(6).map(t => [t.title, t.artist]), [['EMPTY MIRROR','NØX'], ['灯火 (EVERLIGHT)','NØX']]);
  assert.equal(rows.A001[11].bonus, true);
  assert.ok(rows.A002[0].aliases.includes('Straight Outta Jeuno'));
  assert.equal(rows.A003[5].version, 'V3');
  assert.ok(rows.A003.every(t => t.artist === 'DISSØNANCE'));
  assert.equal(rows.L001.find(t => t.sourceId === 'windurst_theme').artist, 'Kaza');
  assert.equal(rows.L001.find(t => t.sourceId === 'vows_eternal_vows').artist, 'Hurami');
});

test('Stable IDs, distinct MP3s and no duplicated launcher replacements', () => {
  const digests = new Map();
  assert.equal(new Set(catalog.map(t => t.id)).size, 95);      // 69 + NØX 07-08 + 24 game songs
  // (2026-12-23) a recording is packaged once. The mount theme is the same recording as the Launcher Collection's
  // Plume de Chocobo, so the two entries share that one file; nothing else may repeat.
  const twins = ['a81fc81a119fc68167cbd5a902bdd059'];
  for (const t of catalog) {
    const digest = hash(fs.readFileSync(t.source));
    assert.ok(!digests.has(digest) || (twins.includes(t.id) && digests.get(digest) === t.source), t.title);
    digests.set(digest, t.source);
    const id = t.albumId === 'L001' ? hash('xifo-launcher:' + t.sourceId) : digest;
    assert.equal(t.id, id.slice(0,32), t.title);
  }
  assert.ok(!rows.L001.some(t => ['chronicle_roots','starlight_a_starlight_to_remember',
    '01_hello_forever','vsr_straight_outta_vanadiel'].includes(t.sourceId)));
});

test('Each collection reaches the end in order. Radio honors existing exclusions and never shuffles interstitials', () => {
  const loads=[];
  const s = new Session(catalog, () => ({
    volume(){},stop(){},dispose(){},load(t){loads.push(t.id);},
  }),()=>{},()=>{});
  const old = rows.A006[0].id;
  s.restore({favorites:[old],exclude:[old]});
  assert.deepEqual(s.prefs.favorites,[old]);
  assert.equal(songs.length,86);
  assert.equal(songs.filter(t=>t.radio).length,62);
  assert.equal(spots.length,8);
  assert.equal(episodes.length,1);
  assert.ok([...spots, ...episodes].every(t=>!t.radio));
  assert.deepEqual(s.pool,songs.filter(t=>t.radio&&t.id!==old).map(t=>t.id));
  for (const {tracks} of albums) {
    loads.length = 0;
    const ids = tracks.map(t => t.id);
    s.start('Album',ids);
    for (const id of ids) {
      assert.equal(s.current.id,id);
      s.next(true);
    }
    assert.deepEqual(loads,ids);
    assert.equal(s.active,false);
    assert.equal(s.current.id,ids[0]);
  }
  s.dispose();
});
