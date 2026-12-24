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

// (2026-12-23) 07-08 complete the NØX LP; Holiday Specials holds the Starlight song; G001-G005 are the game's own
// music, to browse and play but never in Radio.
// (2026-12-24, J's Final Album Numbering) The albums run A001 to A006: Launcher Themes is retired, Gilded Empire is
// A004 (was A005), the NØX LP A005 (was A006), Holiday Specials A006 (was A007).
test('Every collection has one cover that all its tracks show, and ordered track numbers', () => {
  assert.deepEqual(Object.fromEntries(albums.map(a => [a.info.albumId, a.tracks.length])),
    {A001:12, A002:10, A003:8, A004:12, A005:8, A006:1, L001:11, G001:19, G002:1, G003:1, G004:1, G005:2});
  assert.deepEqual(albums.filter(a => a.info.albumId.startsWith('A')).map(a => [a.info.albumId, a.info.album]).sort(), [
    ['A001', "Resonance of Vana'diel"], ['A002', "Straight Outta Vana'diel"], ['A003', 'Chains of Creation'],
    ['A004', 'Gilded Empire'], ['A005', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel'], ['A006', 'Holiday Specials']]);
  assert.ok(!albums.some(a => a.info.album === 'Launcher Themes' || a.info.albumId === 'A007'));
  assert.equal(new Set(albums.map(a => a.info.art)).size, 12);
  for (const {info,tracks} of albums) {
    assert.ok(info.art && fs.statSync(info.art).size > 0);
    // the cover is under the collection's id; only L001 keeps the picture it always had (A001 has J's square one)
    assert.equal(info.art, path.join(media, info.albumId, info.albumId === 'L001' ? 'cover.jpg' : 'cover.webp'));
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
  for (const id of ['A001','A002','A003','A004','A005','A006','P001','G001','G002','G003','G004','G005','G006']) {
    const bytes = fs.readFileSync(path.join(media, id, 'cover.webp'));
    assert.equal(bytes.subarray(0,4).toString('latin1') + bytes.subarray(8,12).toString('latin1'), 'RIFFWEBP', id);
    assert.ok(bytes.length < 600000, id);
  }
  // each final id shows its own album's cover (the same files as the PC player's)
  const cover = id => hash(fs.readFileSync(path.join(media, id, 'cover.webp')));
  assert.equal(cover('A001'), '89bbafcabb63f2a96e0a372c8f9a06429e97c5bdc9ab2be8c36fa3a551e825b0');   // J's square Resonance
  assert.equal(cover('A004'), '40cf32c2d89560a946fb029dc088f26f22c7e7897696f8d19a36406f82622af0');   // Gilded Empire's
  assert.equal(cover('A005'), '868862e4dac2178d36a32d7f8bc63b827457b9e2d1e889db96001c2a73bfc0ac');   // the NØX LP's
  assert.equal(cover('A006'), 'b333371fc957d73f048810a525aa08dd721e31657a8765c80b9811f10aafb0f2');   // Starlight Celebration Special
  assert.ok(!fs.existsSync(path.join(media, 'A007')) && !fs.existsSync(path.join(media, 'A001', 'cover.jpg')));
  // The audio stayed where it was first packaged (J: do not move it), so an audio folder is not the album id:
  // Gilded Empire (A004) plays from A005/, the NØX LP (A005) from A006/, A Starlight to Remember (A006) from A004/.
  rows.A004.forEach(t => assert.equal(t.source, path.join(media, 'A005', String(t.no).padStart(2,'0') + '.mp3'), t.title));
  rows.A005.forEach(t => assert.equal(t.source, path.join(media, 'A006', String(t.no).padStart(2,'0') + '.mp3'), t.title));
  const starlight = rows.A006[0];
  assert.deepEqual([starlight.id, starlight.title, starlight.album], ['e50fabfc73c43daa5fd49030cb49f165', 'A Starlight to Remember', 'Holiday Specials']);
  assert.equal(starlight.source, path.join(media, 'A004', '01.mp3'));
  assert.equal(rows.A004[0].id, '6f0cfb2c0e08f80f1f42b6d36116a58e');                                  // East of Everything
  assert.ok(rows.A004.every(t => t.album === 'Gilded Empire' && t.artist === 'CANDESCENCE'));
  assert.deepEqual(rows.A005.slice(6).map(t => [t.title, t.artist]), [['EMPTY MIRROR','NØX'], ['灯火 (EVERLIGHT)','NØX']]);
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
  const old = rows.A005[0].id;       // HELLO, FOREVER! (the NØX LP)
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

// (2026-12-24) The album ids were renumbered (three now name a different album than before). The app saves song ids
// only, never an album id, so nothing had to be moved over. This pins that: if a preference ever keeps an album id,
// it needs a revision mark and a one-time move like the PC player's (vanasync/app/core.js, finalAlbums).
test('No saved preference holds an album id, so the renumbering moves nothing in the app', () => {
  const saved = [];
  const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(){} }), p => saved.push(JSON.parse(JSON.stringify(p))), ()=>{});
  const gilded = rows.A004[2].id, lp = rows.A005[7].id, starlight = rows.A006[0].id;
  // what an older app saved: the same song ids, whatever their album was called then; album ids are not songs
  s.restore({ favorites: [gilded, 'A005', 'A004'], playlist: [lp, starlight, 'A006'], exclude: [starlight, 'A007'],
    history: [gilded, lp], lastQueue: ['A005', gilded], lastIndex: 0 });
  assert.deepEqual([s.prefs.favorites, s.prefs.playlist, s.prefs.exclude, s.prefs.history, s.prefs.lastQueue],
    [[gilded], [lp, starlight], [starlight], [gilded, lp], [gilded]]);
  s.edit('favorites', lp);
  assert.ok(saved.length > 0);
  const text = JSON.stringify(saved.at(-1));
  assert.ok(!/"[AGLP]\d{3}"/.test(text), text.slice(0, 200));
  // the songs still belong where the listener expects them
  assert.deepEqual([gilded, lp, starlight].map(id => s.tracks.get(id).album),
    ['Gilded Empire', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel', 'Holiday Specials']);
  s.dispose();
});
