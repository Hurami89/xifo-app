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
// (2026-12-25, J and NØX's VANA AFTER HOURS handoff) ROOTS (VANA AFTER HOURS), A007 14: the one song with a picture of
// its own, shown while it plays. The file is named by the song's id, as in the PC player.
const ROOTS = 'ee1fc0bc282b12c3ab856c543003e59b';
const rootsArt = path.join(media, 'A007', ROOTS + '.webp');

// (2026-12-23) 07-08 complete the NØX LP; Holiday Specials holds the Starlight song; G001-G005 are the game's own
// music, to browse and play but never in Radio.
// (2026-12-24, J's Final Album Numbering) The albums run A001 to A006: Launcher Themes is retired, Gilded Empire is
// A004 (was A005), the NØX LP A005 (was A006), Holiday Specials A006 (was A007).
test('Every collection has one cover that all its tracks show, and ordered track numbers', () => {
  assert.deepEqual(Object.fromEntries(albums.map(a => [a.info.albumId, a.tracks.length])),
    {A001:12, A002:10, A003:8, A004:12, A005:8, A006:1, A007:14, L001:11, G001:19, G002:1, G003:1, G004:1, G005:2});
  assert.deepEqual(albums.filter(a => a.info.albumId.startsWith('A')).map(a => [a.info.albumId, a.info.album]).sort(), [
    ['A001', "Resonance of Vana'diel"], ['A002', "Straight Outta Vana'diel"], ['A003', 'Chains of Creation'],
    ['A004', 'Gilded Empire'], ['A005', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel'], ['A006', 'Holiday Specials'],
    ['A007', 'Vana After Hours']]);                    // (2026-12-25) a new album, the next unused id
  assert.ok(!albums.some(a => a.info.album === 'Launcher Themes'));
  assert.equal(new Set(albums.map(a => a.info.art)).size, 13);
  for (const {info,tracks} of albums) {
    assert.ok(info.art && fs.statSync(info.art).size > 0);
    // the cover is under the collection's id; only L001 keeps the picture it always had (A001 has J's square one)
    assert.equal(info.art, path.join(media, info.albumId, info.albumId === 'L001' ? 'cover.jpg' : 'cover.webp'));
    tracks.forEach((song,i) => {
      assert.equal(song.albumId, info.albumId);
      assert.equal(song.no, i+1);
      // (2026-12-25) every song shows its collection's cover, but for the one song with a picture of its own
      assert.equal(song.art, song.id === ROOTS ? rootsArt : info.art, song.title);
      assert.ok(song.artist && song.title);
      assert.equal(song.radio, !info.albumId.startsWith('G'), song.title);
    });
  }
  // the podcast and the station promos show their collection's cover too
  assert.ok(episodes.every(t => t.art === path.join(media, 'P001', 'cover.webp')));
  assert.ok(spots.every(t => t.art === path.join(media, 'G006', 'cover.webp')));
  for (const file of [...['A001','A002','A003','A004','A005','A006','A007','P001','G001','G002','G003','G004','G005','G006']
    .map(id => path.join(media, id, 'cover.webp')), rootsArt]) {
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.subarray(0,4).toString('latin1') + bytes.subarray(8,12).toString('latin1'), 'RIFFWEBP', file);
    assert.ok(bytes.length < 600000, file);
  }
  // each final id shows its own album's cover (the same files as the PC player's)
  const cover = id => hash(fs.readFileSync(path.join(media, id, 'cover.webp')));
  assert.equal(cover('A001'), '89bbafcabb63f2a96e0a372c8f9a06429e97c5bdc9ab2be8c36fa3a551e825b0');   // J's square Resonance
  assert.equal(cover('A004'), '40cf32c2d89560a946fb029dc088f26f22c7e7897696f8d19a36406f82622af0');   // Gilded Empire's
  assert.equal(cover('A005'), '868862e4dac2178d36a32d7f8bc63b827457b9e2d1e889db96001c2a73bfc0ac');   // the NØX LP's
  assert.equal(cover('A006'), 'b333371fc957d73f048810a525aa08dd721e31657a8765c80b9811f10aafb0f2');   // Starlight Celebration Special
  assert.equal(cover('A007'), 'e7b378a463e088b551456995cb04e68259786849aa477109f49de61fff80ec62');   // VANA AFTER HOURS
  assert.equal(hash(fs.readFileSync(rootsArt)), '8564fe9e12f54800a477f0f285a23faa02941dbd64a84b537ff252f66d93d496');   // ROOTS
  assert.ok(!fs.existsSync(path.join(media, 'A001', 'cover.jpg')));
  // (2026-12-25) A007 is Vana After Hours' folder: its 14 recordings, its cover and ROOTS' picture, nothing else
  assert.deepEqual(fs.readdirSync(path.join(media, 'A007')).sort(),
    [...Array.from({length:14}, (_,i) => String(i+1).padStart(2,'0') + '.mp3'), 'cover.webp', ROOTS + '.webp'].sort());
  rows.A007.forEach(t => assert.equal(t.source, path.join(media, 'A007', String(t.no).padStart(2,'0') + '.mp3'), t.title));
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
  assert.equal(new Set(catalog.map(t => t.id)).size, 109);     // 69 + NØX 07-08 + 24 game songs + Vana After Hours' 14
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
  assert.equal(songs.length,100);                      // (2026-12-25) 86 and Vana After Hours' 14, all 14 in Radio
  assert.equal(songs.filter(t=>t.radio).length,76);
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

// (2026-12-25, J and NØX's VANA AFTER HOURS final album handoff) Album A007, the same songs under the same ids as the
// PC player. ROOTS (14) shows its own picture while it plays, from the album and from Radio; the shelf, the album and
// the other 13 songs show the album's cover.
test('Vana After Hours: 14 songs in J’s order, all in Radio; ROOTS alone shows its own picture, only while it plays', () => {
  const album = albums.find(a => a.info.albumId === 'A007');
  const cover = path.join(media, 'A007', 'cover.webp');
  assert.equal(albums.filter(a => a.info.albumId === 'A007' || /after hours/i.test(a.info.album)).length, 1);
  assert.deepEqual([album.info.album, album.info.artist, album.info.art], ['Vana After Hours', 'NØX', cover]);
  assert.deepEqual(album.tracks.map(t => [t.no, t.title, t.artist]), [
    [1, 'Across the Distance (VANA AFTER HOURS)', 'NØX'], [2, 'Beyond the Next Hill (VANA AFTER HOURS)', 'NØX'],
    [3, 'Just One More Cast (VANA AFTER HOURS)', 'NØX'], [4, 'Plume de Chocobo (VANA AFTER HOURS)', 'NØX'],
    [5, 'Dolph-In (VANA AFTER HOURS)', 'NØX'], [6, 'HELLO, FOREVER! (VANA AFTER HOURS)', 'NØX'],
    [7, 'LINK//HEART (VANA AFTER HOURS)', 'NØX'],
    [8, '君と歩いた道 (The Road We Walked Together) (VANA AFTER HOURS)', 'NØX'],
    [9, 'Loaded Dice (VANA AFTER HOURS)', 'NØX'], [10, 'A Different Tomorrow (VANA AFTER HOURS)', 'NØX'],
    [11, 'Beyond the Gold (VANA AFTER HOURS)', 'NØX'], [12, 'EMPTY MIRROR (VANA AFTER HOURS)', 'NØX'],
    [13, '灯火 (EVERLIGHT) (VANA AFTER HOURS)', 'NØX'], [14, 'ROOTS (VANA AFTER HOURS)', 'JØ × NØX']]);
  // the manifest's sha256 of each MP3: the packaged files are the supplied bytes, and each id is its file's
  const SHA = ['4a21965dcf1ca239ad77fda25ee0e964df40fbca2c4f91e92edc67e6de18d109', '94a5cbc975a77dfde2a15f8d9230583b2a7908f411230d44613950ef3e56bf2a',
    'a6f8ad4b70a8d02188ab5bdf00df7d68f5869ae6cb84053bb2f64a61a941e4b5', 'b4af954373a9a81048d13cb0d5d88f3068daff89669facf02559bd1f98185e9d',
    'a1c6be6c1e8b720c329f7fbf458e5dfaee6644cd3c4b4baa9bc3950ac67f8803', '9044990c521c8423cbde91f6bd154bc61f3ccbb4197af451ddc5157568efcdb7',
    'ceaa3fc96a9aad3f7b99913d3b962466edc928590530450b24f8ee40220789a5', '8b4cdeeef286fa93b1afa09bf6ee9e96edcd2ced1a98b39d1af9b9c48a783f7a',
    '502a6075734ffb2a05b0c089588127026bd3c58600511e69410351a539b2bd80', '9dc2bb19be0b35d7d1bd7f200412247b09895218f8482724834a562806c7128c',
    '4feac13299337b562038de54ba97f8116afc8e11bd56c1014cc72c0095397179', '4245628ed3ddbdfe670c42cc2dc61e6406f456ac019e21fe8cccceb99b27c413',
    '8d7c039b92a4ec98e78d50bd92cc908d126a87fcc37fc1e65855e4064b9f9217', 'ee1fc0bc282b12c3ab856c543003e59be6a9e450286ba0f77a3c471358d02295'];
  album.tracks.forEach((t,i) => {
    assert.equal(hash(fs.readFileSync(t.source)), SHA[i], t.title);
    assert.equal(t.id, SHA[i].slice(0,32), t.title);
    assert.deepEqual([t.album, t.albumId, t.role, t.radio], ['Vana After Hours', 'A007', 'song', true], t.title);
    assert.ok(!('ownArt' in t), t.title);
  });
  assert.equal(album.tracks[13].id, ROOTS);
  // one song in the whole catalog shows a picture that is not its collection's: ROOTS, and only its own file
  const coverOf = Object.fromEntries(albums.map(a => [a.info.albumId, a.info.art]));
  assert.deepEqual(songs.filter(t => t.art !== coverOf[t.albumId]).map(t => [t.id, t.art]), [[ROOTS, rootsArt]]);
  assert.deepEqual(album.tracks.map(t => t.art), [...Array(13).fill(cover), rootsArt]);
  assert.notEqual(hash(fs.readFileSync(rootsArt)), hash(fs.readFileSync(cover)));
  // what plays is what the player shows (its Cover is keyed by the playing song): from the album, then from Radio
  const loads = [];
  const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(t){loads.push(t.id);} }), ()=>{}, ()=>{});
  s.restore({});                                       // a listener with nothing saved: no shuffle, nothing excluded
  const ids = album.tracks.map(t => t.id);
  s.start('Album', ids, 12);
  assert.deepEqual([s.current.no, s.current.art], [13, cover]);
  s.next(true);
  assert.deepEqual([s.current.id, s.current.art], [ROOTS, rootsArt]);            // 13 -> ROOTS
  s.start('Album', ids, 0);
  assert.deepEqual([s.current.no, s.current.art], [1, cover]);                    // ROOTS -> another song: the album's cover
  const gilded = rows.A004[0];
  s.start('Album', [gilded.id, ROOTS]);
  assert.equal(s.current.art, path.join(media, 'A004', 'cover.webp'));           // another album
  s.next(true);
  assert.deepEqual([s.current.id, s.current.art], [ROOTS, rootsArt]);            // another album -> ROOTS
  // Radio plays the same records: all 14 are in the pool once, ROOTS with its own picture
  assert.deepEqual(s.pool.filter(id => ids.includes(id)), ids);
  assert.equal(new Set(s.pool).size, s.pool.length);
  assert.equal(s.tracks.get(ROOTS).art, rootsArt);
  // a listener can still take a song out of Radio, and that choice is kept
  s.edit('exclude', ids[1]);
  assert.deepEqual(s.pool.filter(id => ids.includes(id)), ids.filter(id => id !== ids[1]));
  s.dispose();
});
