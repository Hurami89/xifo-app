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
    // (2026-12-26) The Dunes (A008), and four more battle themes: Vol. VI's three and Vol. XX's bonus track
    {A001:12, A002:10, A003:8, A004:12, A005:8, A006:1, A007:14, A008:6, A009:4, A010:5, A011:1, L001:11, G001:23, G002:1, G003:1, G004:1, G005:2});
  // (2026-12-26, J's Title and Artist Consistency handoff) the names as J's approved list writes them
  assert.deepEqual(albums.filter(a => a.info.albumId.startsWith('A')).map(a => [a.info.albumId, a.info.album]).sort(), [
    ['A001', "RESONANCE OF VANA'DIEL"], ['A002', "Straight Outta Vana'diel"], ['A003', 'CHAINS OF CREATION'],
    ['A004', 'GILDED EMPIRE'], ['A005', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel'], ['A006', 'Holiday Specials'],
    ['A007', 'VANA AFTER HOURS'],                      // (2026-12-25) a new album, the next unused id
    ['A008', 'The Dunes'],                             // (2026-12-26) and the next
    ['A009', 'Melodies of Forever — Boss Chronicles Vol. 01'],  // (2026-12-27) and the next
    ['A010', 'Before the World Awoke | 世界が目覚める前に'],   // (2026-12-30) and the next
    ['A011', 'ÆTHERIS — Hymns Before the Sky']]);      // (2027-01-01) and the next
  assert.ok(!albums.some(a => a.info.album === 'Launcher Themes'));
  assert.equal(new Set(albums.map(a => a.info.art)).size, 17);
  // (2026-12-26) the rows of two battle volumes show their volume's cover: Vol. XX (its bonus track too) and Vol. VI
  const volumeArt = Object.fromEntries([...XX.map(id => [id, coverXX]), ...VI.map(id => [id, coverVI])]);
  for (const {info,tracks} of albums) {
    assert.ok(info.art && fs.statSync(info.art).size > 0);
    // the cover is under the collection's id; only L001 keeps the picture it always had (A001 has J's square one)
    assert.equal(info.art, path.join(media, info.albumId, info.albumId === 'L001' ? 'cover.jpg' : 'cover.webp'));
    tracks.forEach((song,i) => {
      assert.equal(song.albumId, info.albumId);
      // (2026-12-26) Battle Themes is listed by volume, and a song's number never changes: its last seven rows keep
      // the PC catalog's numbers (Vol. VI 21-23, then Vol. XX's bonus 20 and its three themes 17-19)
      assert.equal(song.no, info.albumId === 'G001' ? [...Array.from({length:16}, (_,n) => n+1), 21, 22, 23, 20, 17, 18, 19][i] : i+1);
      // (2026-12-25) every song shows its collection's cover, but for the one song with a picture of its own
      assert.equal(song.art, song.id === ROOTS ? rootsArt : ['A010', 'A011'].includes(info.albumId) ? path.join(media, info.albumId, song.id + '.webp') : volumeArt[song.id] ?? info.art, song.title);
      assert.ok(song.artist && song.title);
      assert.equal(song.radio, !info.albumId.startsWith('G') && info.albumId !== 'A009', song.title);
    });
  }
  // the podcast and the station promos show their collection's cover too
  assert.ok(episodes.every(t => t.art === path.join(media, 'P001', 'cover.webp')));
  assert.ok(spots.every(t => t.art === path.join(media, 'G006', 'cover.webp')));
  for (const file of [...['A001','A002','A003','A004','A005','A006','A007','A008','A009','A010','A011','P001','G001','G002','G003','G004','G005','G006']
    .map(id => path.join(media, id, 'cover.webp')), rootsArt, coverXX, coverVI]) {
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
  assert.ok(rows.A004.every(t => t.album === 'GILDED EMPIRE' && t.artist === 'CANDESCENCE'));
  assert.deepEqual(rows.A005.slice(6).map(t => [t.title, t.artist]), [['虚ろな鏡 (EMPTY MIRROR)','NØX'], ['灯火 (EVERLIGHT)','NØX']]);
  assert.equal(rows.A001[11].bonus, true);
  assert.ok(rows.A002[0].aliases.includes('Straight Outta Jeuno'));
  assert.equal(rows.A003[5].version, 'V3');
  assert.ok(rows.A003.every(t => t.artist === 'DISSØNANCE'));
  assert.equal(rows.L001.find(t => t.sourceId === 'windurst_theme').artist, 'Kaza');
  assert.equal(rows.L001.find(t => t.sourceId === 'vows_eternal_vows').artist, 'Hurami');
});

test('Stable IDs, distinct MP3s and no duplicated launcher replacements', () => {
  const digests = new Map();
  // (2026-12-27) + Boss Chronicles' 4
  // 69 + NØX 07-08 + 24 game songs + Vana After Hours' 14; (2026-12-26) + The Dunes' 6, Vol. VI's 3, Vol. XX's bonus
  assert.equal(new Set(catalog.map(t => t.id)).size, 129);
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
  assert.equal(songs.length,120);                      // (2026-12-25) 86 and Vana After Hours' 14, all 14 in Radio
  assert.equal(songs.filter(t=>t.radio).length,88);    // (2026-12-26) and The Dunes' 6; the 4 new battle tracks are not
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
    ['GILDED EMPIRE', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel', 'Holiday Specials']);
  s.dispose();
});

// (2026-12-25, J and NØX's VANA AFTER HOURS final album handoff) Album A007, the same songs under the same ids as the
// PC player. ROOTS (14) shows its own picture while it plays, from the album and from Radio; the shelf, the album and
// the other 13 songs show the album's cover.
test('Vana After Hours: 14 songs in J’s order, all in Radio; ROOTS alone shows its own picture, only while it plays', () => {
  const album = albums.find(a => a.info.albumId === 'A007');
  const cover = path.join(media, 'A007', 'cover.webp');
  assert.equal(albums.filter(a => a.info.albumId === 'A007' || /after hours/i.test(a.info.album)).length, 1);
  assert.deepEqual([album.info.album, album.info.artist, album.info.art], ['VANA AFTER HOURS', 'NØX', cover]);
  // (2026-12-26, J's Title and Artist Consistency handoff) the album is its own field and no longer part of a title;
  // 13 is EVERLIGHT, ROOTS is credited J-NULL × NØX. The handoff's titles are aliases.
  assert.deepEqual(album.tracks.map(t => [t.no, t.title, t.artist]), [
    [1, 'Across the Distance', 'NØX'], [2, 'Beyond the Next Hill', 'NØX'],
    [3, 'Just One More Cast', 'NØX'], [4, 'Plume de Chocobo', 'NØX'],
    [5, 'Dolph-In', 'NØX'], [6, 'HELLO, FOREVER!', 'NØX'],
    [7, 'LINK//HEART', 'NØX'],
    [8, '君と歩いた道 (The Road We Walked Together)', 'NØX'],
    [9, 'Loaded Dice', 'NØX'], [10, 'A Different Tomorrow', 'NØX'],
    [11, 'Beyond the Gold', 'NØX'], [12, 'EMPTY MIRROR', 'NØX'],
    [13, 'EVERLIGHT', 'NØX'], [14, 'ROOTS', 'J-NULL × NØX']]);
  assert.ok(album.tracks[6].aliases.includes('LINK//HEART (VANA AFTER HOURS)') && album.tracks[13].aliases.includes('ROOTS (VANA AFTER HOURS)'));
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
    assert.deepEqual([t.album, t.albumId, t.role, t.radio], ['VANA AFTER HOURS', 'A007', 'song', true], t.title);
    assert.ok(!('ownArt' in t), t.title);
  });
  assert.equal(album.tracks[13].id, ROOTS);
  // ROOTS and each A010 and A011 song use individual artwork. G001 uses volume covers.
  const coverOf = Object.fromEntries(albums.map(a => [a.info.albumId, a.info.art]));
  const individualArt = [[ROOTS, rootsArt], ...[...rows.A010, ...rows.A011].map(t => [t.id, path.join(media, t.albumId, t.id + '.webp')])];
  assert.deepEqual(songs.filter(t => t.art !== coverOf[t.albumId] && t.albumId !== 'G001').map(t => [t.id, t.art]), individualArt);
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

// ---------- (2026-12-26) J and NØX's four handoffs of 25 and 26 Dec ----------
// The Dunes (album A008); Melodies of Forever: Battle Themes Vol. VI — The Linkshell Calls; Vol. XX's bonus track and
// the covers of those two volumes; and J's Title and Artist Consistency list. The PC player (vanasync/catalog.json,
// 0.19.0) carries the same titles, artists, albums and ids: this table was written from it.
// Every song but the Launcher Collection's: collection, number, id, title, artist.
const TABLE = [
  ["A004", 1, "6f0cfb2c0e08f80f1f42b6d36116a58e", "East of Everything", "CANDESCENCE"],
  ["A004", 2, "1201d77537cbbe4f7d8f2416960709fc", "Silk & Gold", "CANDESCENCE"],
  ["A004", 3, "bcce68ccea4f8a340e4e252b3948be4f", "Gilded Empire", "CANDESCENCE"],
  ["A004", 4, "4496bd9e2dd6e5d0ed8210e37ff5f835", "Strings Attached", "CANDESCENCE"],
  ["A004", 5, "6c6d653cc754bd05f61802db893c4e7d", "Borrowed Monsters", "CANDESCENCE"],
  ["A004", 6, "a7f1a83c57dbe52f1d33fdd0b4cc238f", "Loaded Dice", "CANDESCENCE"],
  ["A004", 7, "4ef9e09af4de44f8ea9788f2ee81094e", "Beneath the Gold", "CANDESCENCE"],
  ["A004", 8, "7a703db1ad663a2514ace6f6afb2e681", "The City Will Not Fall", "CANDESCENCE"],
  ["A004", 9, "76340fcbc1d655831583905bfbfa891e", "A Different Tomorrow", "CANDESCENCE"],
  ["A004", 10, "90df56d475338d86ca653dbf36317cca", "Divine Machinery", "CANDESCENCE"],
  ["A004", 11, "a38cb324aaf6fbd5121949b772ed2533", "The Last Wager", "CANDESCENCE"],
  ["A004", 12, "ef1e978e6cb0dcd0aed7a247ea9c719b", "Beyond the Gold", "CANDESCENCE"],
  ["A005", 1, "2a387f0e825feff9fa43374e7c6fa514", "HELLO, FOREVER!", "NØX"],
  ["A005", 2, "c38a4ec23c0965419e338d2236a95521", "おはよう、世界！ (Good Morning, World!)", "NØX"],
  ["A005", 3, "9167618fa4e4e8b21f7402c52dc4785d", "心をつないで (LINK//HEART)", "NØX"],
  ["A005", 4, "bc73b7568819cd4a5724d552c0a8d8ce", "君と歩いた道 (The Road We Walked Together)", "NØX"],
  ["A005", 5, "3b50b306462fdf3ce701f9d8dc874a49", "風を追いかけて (CHASE THE WIND!)", "NØX"],
  ["A005", 6, "e7120f7cf29ab3810cfafacf41eaf9a3", "クリスタルライン (CRYSTAL LINE)", "NØX"],
  ["A005", 7, "c4d64554ffeec24a1e3c85af55a2532f", "虚ろな鏡 (EMPTY MIRROR)", "NØX"],
  ["A005", 8, "433a89f3698067c89bf33972f50b4326", "灯火 (EVERLIGHT)", "NØX"],
  ["A001", 1, "08956e3bb33d4af5fd4d0236f78c1e17", "A World Unwritten", "J-NULL × NØX"],
  ["A001", 2, "90eea983b5b6b3c81e45f8f3feaecbbe", "The Weight of a Crown", "J-NULL × NØX"],
  ["A001", 3, "a886a5ff25343d26d5e4e796f178e4bd", "Roots", "J-NULL × NØX"],
  ["A001", 4, "2b269486c1328a47e83306854a7ff6b8", "Built, Not Born", "J-NULL × NØX"],
  ["A001", 5, "d6f1012736fa06a0bb8f204895cb08c5", "Against the Grain", "J-NULL × NØX"],
  ["A001", 6, "0b39106d316bd6123a50c7a1ab24f145", "Wonder", "J-NULL × NØX"],
  ["A001", 7, "896acc942bdd10bcc1691a20fa00be33", "No Wrong Notes", "J-NULL × NØX"],
  ["A001", 8, "e0d96a3544715624f957c245a4affa47", "Somewhere to Belong", "J-NULL × NØX"],
  ["A001", 9, "6b8bd45b4a179140f20acfd831befc31", "The Space Between", "J-NULL × NØX"],
  ["A001", 10, "ca1d11bb977d26c7451608f5378ffc0f", "Common Ground", "J-NULL × NØX"],
  ["A001", 11, "3e5a50fbcdc43bf56f3f156e77cbc804", "Resonance", "J-NULL × NØX"],
  ["A001", 12, "95633ad87e248fb2128eb0aea21cd6bb", "XP FARMING (Limit Break)", "J-NULL × NØX"],
  ["A002", 1, "e3f3d0941f526aa4f133afc727cfa922", "Straight Outta Vana'diel", "J-NULL × NØX"],
  ["A002", 2, "b91dacdbc75a9f1bad2a27d13496cd3f", "Chocobo Drift", "J-NULL × NØX"],
  ["A002", 3, "d10454e0e2f66709be062f0f9c1d3b29", "No Gil, No Problem", "J-NULL × NØX"],
  ["A002", 4, "fb45d47172ab876e610aa839d0f628ed", "Moogle Frequency", "J-NULL × NØX"],
  ["A002", 5, "349459b1f54437b3e0f546a90719754b", "Aggro Magnet", "J-NULL × NØX"],
  ["A002", 6, "4c93cd96b4d0baa71999a507eabd9223", "Home Point Hijack", "J-NULL × NØX"],
  ["A002", 7, "001cc7d9978f887fb7dee0e661c7ad97", "Too Cool to Warp", "J-NULL × NØX"],
  ["A002", 8, "6756633a8ac9a8fda508c239bc138051", "Linkshell After Dark", "J-NULL × NØX"],
  ["A002", 9, "a8130989cb4589d05919881431e6e69f", "Ballista Bounce", "J-NULL × NØX"],
  ["A002", 10, "b2928dd2e0b17496035607263da8b194", "Don't Touch That Dial", "J-NULL × NØX"],
  ["A003", 1, "ce91505732fbf4e4c694b5f4c819bf4a", "FADED MEMORIES", "DISSØNANCE"],
  ["A003", 2, "4f0939643d9fb0c260b532e9368d8a11", "THE LOST CITY", "DISSØNANCE"],
  ["A003", 3, "13ad01fb1d0e715b38087a0e9c0082d2", "EMPTY SALVATION", "DISSØNANCE"],
  ["A003", 4, "ea48d61fb8a15629c695c37bc0a01b97", "DIVINE ERROR", "DISSØNANCE"],
  ["A003", 5, "06d015e5f0e58235469b6de7bae246a1", "THREE PATHS", "DISSØNANCE"],
  ["A003", 6, "a31904785b4cc15c482a952a531f5cb9", "THE LAST VERSE", "DISSØNANCE"],
  ["A003", 7, "b353edb0e1785ea3fa37d93a0d9087dd", "CHAINS OF CREATION", "DISSØNANCE"],
  ["A003", 8, "ff4de6d86ed973212cdcde11951107a2", "SILENCE", "DISSØNANCE"],
  ["A006", 1, "e50fabfc73c43daa5fd49030cb49f165", "A Starlight to Remember", "DISSØNANCE"],
  ["A007", 1, "4a21965dcf1ca239ad77fda25ee0e964", "Across the Distance", "NØX"],
  ["A007", 2, "94a5cbc975a77dfde2a15f8d9230583b", "Beyond the Next Hill", "NØX"],
  ["A007", 3, "a6f8ad4b70a8d02188ab5bdf00df7d68", "Just One More Cast", "NØX"],
  ["A007", 4, "b4af954373a9a81048d13cb0d5d88f30", "Plume de Chocobo", "NØX"], ["A007", 5, "a1c6be6c1e8b720c329f7fbf458e5dfa", "Dolph-In", "NØX"],
  ["A007", 6, "9044990c521c8423cbde91f6bd154bc6", "HELLO, FOREVER!", "NØX"], ["A007", 7, "ceaa3fc96a9aad3f7b99913d3b962466", "LINK//HEART", "NØX"],
  ["A007", 8, "8b4cdeeef286fa93b1afa09bf6ee9e96", "君と歩いた道 (The Road We Walked Together)", "NØX"],
  ["A007", 9, "502a6075734ffb2a05b0c08958812702", "Loaded Dice", "NØX"],
  ["A007", 10, "9dc2bb19be0b35d7d1bd7f200412247b", "A Different Tomorrow", "NØX"],
  ["A007", 11, "4feac13299337b562038de54ba97f811", "Beyond the Gold", "NØX"],
  ["A007", 12, "4245628ed3ddbdfe670c42cc2dc61e64", "EMPTY MIRROR", "NØX"], ["A007", 13, "8d7c039b92a4ec98e78d50bd92cc908d", "EVERLIGHT", "NØX"],
  ["A007", 14, "ee1fc0bc282b12c3ab856c543003e59b", "ROOTS", "J-NULL × NØX"],
  ["A008", 1, "6d316b90f3f40ebd07b41d7d24f18d02", "{Party} {Do you need it?}", "J-NULL × NØX"],
  ["A008", 2, "fbb28aeb7562ef03734a42838fd4c78b", "Back to {Camp}", "J-NULL × NØX"],
  ["A008", 3, "98e8e0492ec3c488ba42eab403249726", "{No more MP!} <call14>", "J-NULL × NØX"],
  ["A008", 4, "0c4cf770397420412be886c8865e339d", "{Magicked Skull} {Can I have it?}", "J-NULL × NØX"],
  ["A008", 5, "92f0771382432e3234864646a1ad7b98", "{Raise} {please}", "J-NULL × NØX"],
  ["A008", 6, "80dbb921fdea685c4632e40deebdfa07", "300 TNL {Just for a short time is fine.} (Camp Take)", "J-NULL × NØX"],
  ["A009", 1, "2b190d9a7646adcb2a7902a1fa92cf22", "The Tunnels Have Teeth | BOSS-001", "J-NULL × NØX"],
  ["A009", 2, "a8fb0eb71cb8e3d150e5f6e3c315616b", "A Throne Built on Sorrow | BOSS-002A", "J-NULL × NØX"],
  ["A009", 3, "5f2fa97a978bb7917a386ba7e0e00bd6", "When the Crown Breaks | BOSS-002B", "J-NULL × NØX"],
  ["A009", 4, "73d37f318716d69c13e26110a5c93d6e", "VanaSync Boss Victory Fanfare | FAN-001", "J-NULL × NØX"],
  ["A010", 1, "8087955f9503006b39e5819f32e7daed", "The Shore That Waited — 帰る場所 (Chamber Overture)", "J-NULL × NØX"],
  ["A010", 2, "e68811cdb05ec36435a7a611ca3d2237", "The Sun Goes Down Twice", "J-NULL × NØX"],
  ["A010", 3, "0543cc542fe9de6f89100ff1b835e811", "帰り道", "J-NULL × NØX"],
  ["A010", 4, "a0b0eedb8dc96f5e3da8ef12759033b2", "The Sun Goes Down Twice (Remix)", "J-NULL × NØX"],
  ["A010", 5, "383b64b9ceb3cb8d60e0b5939d074696", "The Shore That Waited — 帰る場所 (Piano Reprise)", "J-NULL × NØX"],
  ["A011", 1, "dbb1ae0403b68fffff70866353ec7a4d", "Breath | O-ma — ÆTHERIS Hymn I", "DISSØNANCE"],
  ["G001", 1, "78d5829eb5edc85aaea418f897e9e4bc", "Against the Odds (Solo Battle)", "J-NULL × NØX"],
  ["G001", 2, "371d6059e3fd4ac4601d02feede4d9c2", "Beyond the Veil (Party Battle)", "J-NULL × NØX"],
  ["G001", 3, "2b914a51e1d9fdf0cc804fe65ac950c7", "The March of Many (Alliance Battle)", "J-NULL × NØX"],
  ["G001", 4, "9c66b7937662c2ab3decdd756805756d", "Choose to Fight (Special Battle Theme XIFO Exclusive)", "J-NULL × NØX"],
  ["G001", 5, "27adee817a1e00eba5b248e5a1c6242b", "One Blade Drawn (Solo Battle)", "J-NULL × NØX"],
  ["G001", 6, "b6e9cf99832a513f32ff353a5d7e14a7", "Crossing Blades (Party Battle)", "J-NULL × NØX"],
  ["G001", 7, "06f2995e3808ac30cbbc46757c9d9bec", "All Banners Rise (Alliance Battle)", "J-NULL × NØX"],
  ["G001", 8, "a3697f7726a0919474469e73a9426d5e", "Unbroken Resolve (Solo Battle)", "J-NULL × NØX"],
  ["G001", 9, "a79ec70674c12e87d24499518b48975d", "Bound by Valor (Party Battle)", "J-NULL × NØX"],
  ["G001", 10, "6aa26e5855351065c078e6670451d907", "When Legends Collide (Alliance Battle)", "J-NULL × NØX"],
  ["G001", 11, "c94e4b1bd4dd711d8e9f0dba5a767e92", "Paradigm of Heroes (Solo Battle)", "J-NULL × NØX"],
  ["G001", 12, "b0116d1e6e030ea54c16dd37ebe1312c", "Silver Horizon (Party Battle)", "J-NULL × NØX"],
  ["G001", 13, "945a76782a8cef38a3a4c6ddb9073d16", "Beyond the Firmament (Alliance Battle)", "J-NULL × NØX"],
  ["G001", 14, "8814366efabd74286d13a6acd454d5aa", "Right on Cue (Solo Battle)", "J-NULL × NØX"],
  ["G001", 15, "fd8bf63f04afcf0de1d227414d39930c", "In Perfect Sync (Party Battle)", "J-NULL × NØX"],
  ["G001", 16, "70398fae1f1d0d8f1b8b028140676a57", "The Final Gambit (Alliance Battle)", "J-NULL × NØX"],
  ["G001", 21, "2c61edc3579de86bc1c2fac46c852337", "One Blade Out", "J-NULL × NØX"],
  ["G001", 22, "0733747fb0dfcc5660e0e290df3248f2", "Close the Chain", "J-NULL × NØX"],
  ["G001", 23, "a3c76d99ec204d8805fde04fe87ad068", "When the Third Horn Sounds", "J-NULL × NØX"],
  ["G001", 20, "1142a2df610662628fafe558647c4f4e", "The First Experiment (Origin Story)", "J-NULL × NØX"],
  ["G001", 17, "274a2e6c19d187180d1f90d1bcac8906", "The Second Experiment (Solo Battle)", "J-NULL × NØX"],
  ["G001", 18, "10646fb0b84a20ff58bb82a69c3f74b2", "The Third Experiment (Party Battle)", "J-NULL × NØX"],
  ["G001", 19, "725d73fa95b2a5cd9445c26376556032", "The Fourth Experiment (Alliance Battle)", "J-NULL × NØX"],
  ["G002", 1, "637919e33cab000692ebb548c65e41d2", "Just One More Cast (Fishing Theme)", "J-NULL × NØX"],
  ["G003", 1, "8996907e7d6ce42800f52a109524551c", "Beyond the Next Hill (Venture Theme)", "J-NULL × NØX"],
  ["G004", 1, "f98c00e87087de1a538dab2f68df7044", "A Place to Call Home (Mog House Theme)", "J-NULL × NØX"],
  ["G005", 1, "a81fc81a119fc68167cbd5a902bdd059", "Plume de Chocobo (Les Ailes de l’Envol) (Mount Theme)", "J-NULL × NØX"],
  ["G005", 2, "f6cd2a40ef24480b49617cb31cdc9cef", "Plume de Chocobo (Mount Theme)", "J-NULL × NØX"]];
// What each renamed or re-credited song was called before (app 2.2.12): id, the older title, the older artist (null:
// that one did not change).
const OLD = [
  ["4496bd9e2dd6e5d0ed8210e37ff5f835", "Strings Attached — Puppetmaster", null],
  ["6c6d653cc754bd05f61802db893c4e7d", "Borrowed Monsters — Blue Mage", null], ["a7f1a83c57dbe52f1d33fdd0b4cc238f", "Loaded Dice — Corsair", null],
  ["2a387f0e825feff9fa43374e7c6fa514", null, "NOX"], ["c38a4ec23c0965419e338d2236a95521", null, "NOX"],
  ["9167618fa4e4e8b21f7402c52dc4785d", "LINK//HEART", "NOX"], ["bc73b7568819cd4a5724d552c0a8d8ce", null, "NOX"],
  ["e7120f7cf29ab3810cfafacf41eaf9a3", "CRYSTAL LINE", null], ["c4d64554ffeec24a1e3c85af55a2532f", "EMPTY MIRROR", null],
  ["08956e3bb33d4af5fd4d0236f78c1e17", null, "J-NULL × NOX"], ["90eea983b5b6b3c81e45f8f3feaecbbe", null, "J-NULL × NOX"],
  ["a886a5ff25343d26d5e4e796f178e4bd", null, "J-NULL × NOX"], ["2b269486c1328a47e83306854a7ff6b8", null, "J-NULL × NOX"],
  ["d6f1012736fa06a0bb8f204895cb08c5", null, "J-NULL × NOX"], ["0b39106d316bd6123a50c7a1ab24f145", null, "J-NULL × NOX"],
  ["896acc942bdd10bcc1691a20fa00be33", null, "J-NULL × NOX"], ["e0d96a3544715624f957c245a4affa47", null, "J-NULL × NOX"],
  ["6b8bd45b4a179140f20acfd831befc31", null, "J-NULL × NOX"], ["ca1d11bb977d26c7451608f5378ffc0f", null, "J-NULL × NOX"],
  ["3e5a50fbcdc43bf56f3f156e77cbc804", null, "J-NULL × NOX"], ["e3f3d0941f526aa4f133afc727cfa922", "Straight Outta Vana’diel", "J-NULL × NOX"],
  ["b91dacdbc75a9f1bad2a27d13496cd3f", null, "J-NULL × NOX"], ["d10454e0e2f66709be062f0f9c1d3b29", null, "J-NULL × NOX"],
  ["fb45d47172ab876e610aa839d0f628ed", null, "J-NULL × NOX"], ["349459b1f54437b3e0f546a90719754b", null, "J-NULL × NOX"],
  ["4c93cd96b4d0baa71999a507eabd9223", null, "J-NULL × NOX"], ["001cc7d9978f887fb7dee0e661c7ad97", null, "J-NULL × NOX"],
  ["6756633a8ac9a8fda508c239bc138051", null, "J-NULL × NOX"], ["a8130989cb4589d05919881431e6e69f", null, "J-NULL × NOX"],
  ["b2928dd2e0b17496035607263da8b194", "Don’t Touch That Dial", "J-NULL × NOX"], ["ce91505732fbf4e4c694b5f4c819bf4a", "Faded Memories", null],
  ["4f0939643d9fb0c260b532e9368d8a11", "The Lost City", null], ["13ad01fb1d0e715b38087a0e9c0082d2", "Empty Salvation", null],
  ["ea48d61fb8a15629c695c37bc0a01b97", "Divine Error", null], ["06d015e5f0e58235469b6de7bae246a1", "Three Paths", null],
  ["a31904785b4cc15c482a952a531f5cb9", "The Last Verse", null], ["b353edb0e1785ea3fa37d93a0d9087dd", "Chains of Creation", null],
  ["ff4de6d86ed973212cdcde11951107a2", "Silence", null], ["4a21965dcf1ca239ad77fda25ee0e964", "Across the Distance (VANA AFTER HOURS)", null],
  ["94a5cbc975a77dfde2a15f8d9230583b", "Beyond the Next Hill (VANA AFTER HOURS)", null],
  ["a6f8ad4b70a8d02188ab5bdf00df7d68", "Just One More Cast (VANA AFTER HOURS)", null],
  ["b4af954373a9a81048d13cb0d5d88f30", "Plume de Chocobo (VANA AFTER HOURS)", null],
  ["a1c6be6c1e8b720c329f7fbf458e5dfa", "Dolph-In (VANA AFTER HOURS)", null],
  ["9044990c521c8423cbde91f6bd154bc6", "HELLO, FOREVER! (VANA AFTER HOURS)", null],
  ["ceaa3fc96a9aad3f7b99913d3b962466", "LINK//HEART (VANA AFTER HOURS)", null],
  ["8b4cdeeef286fa93b1afa09bf6ee9e96", "君と歩いた道 (The Road We Walked Together) (VANA AFTER HOURS)", null],
  ["502a6075734ffb2a05b0c08958812702", "Loaded Dice (VANA AFTER HOURS)", null],
  ["9dc2bb19be0b35d7d1bd7f200412247b", "A Different Tomorrow (VANA AFTER HOURS)", null],
  ["4feac13299337b562038de54ba97f811", "Beyond the Gold (VANA AFTER HOURS)", null],
  ["4245628ed3ddbdfe670c42cc2dc61e64", "EMPTY MIRROR (VANA AFTER HOURS)", null],
  ["8d7c039b92a4ec98e78d50bd92cc908d", "灯火 (EVERLIGHT) (VANA AFTER HOURS)", null],
  ["ee1fc0bc282b12c3ab856c543003e59b", "ROOTS (VANA AFTER HOURS)", "JØ × NØX"],
  ["78d5829eb5edc85aaea418f897e9e4bc", "Against the Odds (Solo)", "J-NULL × NOX"],
  ["371d6059e3fd4ac4601d02feede4d9c2", "Beyond the Veil (Party)", "J-NULL × NOX"],
  ["2b914a51e1d9fdf0cc804fe65ac950c7", "The March of Many (Alliance)", "J-NULL × NOX"],
  ["27adee817a1e00eba5b248e5a1c6242b", "One Blade Drawn (Solo)", "J-NULL × NOX"],
  ["b6e9cf99832a513f32ff353a5d7e14a7", "Crossing Blades (Party)", "J-NULL × NOX"],
  ["06f2995e3808ac30cbbc46757c9d9bec", "All Banners Rise (Alliance)", "J-NULL × NOX"],
  ["a3697f7726a0919474469e73a9426d5e", "Unbroken Resolve (Solo)", "J-NULL × NOX"],
  ["a79ec70674c12e87d24499518b48975d", "Bound by Valor (Party)", "J-NULL × NOX"],
  ["6aa26e5855351065c078e6670451d907", "When Legends Collide (Alliance)", "J-NULL × NOX"],
  ["c94e4b1bd4dd711d8e9f0dba5a767e92", "Paradigm of Heroes (Solo)", "J-NULL × NOX"],
  ["b0116d1e6e030ea54c16dd37ebe1312c", "Silver Horizon (Party)", "J-NULL × NOX"],
  ["945a76782a8cef38a3a4c6ddb9073d16", "Beyond the Firmament (Alliance)", "J-NULL × NOX"],
  ["8814366efabd74286d13a6acd454d5aa", "Right on Cue (Solo)", "J-NULL × NOX"],
  ["fd8bf63f04afcf0de1d227414d39930c", "In Perfect Sync (Party)", "J-NULL × NOX"],
  ["70398fae1f1d0d8f1b8b028140676a57", "The Final Gambit (Alliance)", "J-NULL × NOX"],
  ["274a2e6c19d187180d1f90d1bcac8906", "The Second Experiment (Solo)", "J-NULL × NOX"],
  ["10646fb0b84a20ff58bb82a69c3f74b2", "The Third Experiment (Party)", "J-NULL × NOX"],
  ["725d73fa95b2a5cd9445c26376556032", "The Fourth Experiment (Alliance)", "J-NULL × NOX"]];
const XX = ['1142a2df610662628fafe558647c4f4e', '274a2e6c19d187180d1f90d1bcac8906', '10646fb0b84a20ff58bb82a69c3f74b2',
  '725d73fa95b2a5cd9445c26376556032'];
const VI = ['2c61edc3579de86bc1c2fac46c852337', '0733747fb0dfcc5660e0e290df3248f2', 'a3c76d99ec204d8805fde04fe87ad068'];
const coverXX = path.join(media, 'G001', 'profile-5.webp'), coverVI = path.join(media, 'G001', 'profile-6.webp');

test('Titles, artists and albums are the ones J approved, for every song, under the id, file and place it had', () => {
  assert.deepEqual(songs.filter(t => t.albumId !== 'L001').map(t => [t.albumId, t.no, t.id, t.title, t.artist]), TABLE);
  // no title carries its album, its artist or a marketing suffix; the album is its own field
  for (const [id] of OLD) {
    const t = songs.find(t => t.id === id);
    assert.ok(!/VANA AFTER HOURS|Official Audio|J-NULL|NØX|NOX|\|/.test(t.title), t.title);
  }
  assert.deepEqual(albums.filter(a => a.info.albumId.startsWith('A')).map(a => [a.info.albumId, a.info.album, a.info.artist]).sort(), [
    ['A001', "RESONANCE OF VANA'DIEL", 'J-NULL × NØX'], ['A002', "Straight Outta Vana'diel", 'J-NULL × NØX'],
    ['A003', 'CHAINS OF CREATION', 'DISSØNANCE'], ['A004', 'GILDED EMPIRE', 'CANDESCENCE'],
    ['A005', 'また、ヴァナ・ディールで。｜See You Again in Vana’diel', 'NØX'], ['A006', 'Holiday Specials', 'DISSØNANCE'],
    ['A007', 'VANA AFTER HOURS', 'NØX'], ['A008', 'The Dunes', 'J-NULL × NØX'],
    ['A009', 'Melodies of Forever — Boss Chronicles Vol. 01', 'J-NULL × NØX'],
    ['A010', 'Before the World Awoke | 世界が目覚める前に', 'J-NULL × NØX'],
    ['A011', 'ÆTHERIS — Hymns Before the Sky', 'DISSØNANCE']]);
  // an album's songs all name that album; a battle theme names its volume (below)
  for (const {info,tracks} of albums.filter(a => a.info.albumId !== 'G001')) assert.ok(tracks.every(t => t.album === info.album), info.album);
  // J's preserve list, and the songs his list does not name, read as they did
  const kept = id => { const t = songs.find(t => t.id === id); return [t.title, t.artist]; };
  assert.deepEqual(kept('95633ad87e248fb2128eb0aea21cd6bb'), ['XP FARMING (Limit Break)', 'J-NULL × NØX']);
  assert.deepEqual(kept('e50fabfc73c43daa5fd49030cb49f165'), ['A Starlight to Remember', 'DISSØNANCE']);
  assert.deepEqual(kept('9c66b7937662c2ab3decdd756805756d'), ['Choose to Fight (Special Battle Theme XIFO Exclusive)', 'J-NULL × NØX']);
  assert.deepEqual(kept('637919e33cab000692ebb548c65e41d2'), ['Just One More Cast (Fishing Theme)', 'J-NULL × NØX']);
  assert.deepEqual(kept('f6cd2a40ef24480b49617cb31cdc9cef'), ['Plume de Chocobo (Mount Theme)', 'J-NULL × NØX']);
  assert.deepEqual(rows.L001.map(t => t.title).filter(title => !title.endsWith('(Launcher Version)')), []);
  // two recordings share a title now; they stay two songs, told apart by their album
  assert.deepEqual(songs.filter(t => t.title === 'Beyond the Gold').map(t => [t.albumId, t.album, t.artist]),
    [['A004', 'GILDED EMPIRE', 'CANDESCENCE'], ['A007', 'VANA AFTER HOURS', 'NØX']]);
  assert.deepEqual(songs.filter(t => t.title === 'HELLO, FOREVER!').map(t => t.album),
    ['また、ヴァナ・ディールで。｜See You Again in Vana’diel', 'VANA AFTER HOURS']);
});

test('What a song was called or credited before still finds it: the screen’s own search, run on the catalog', () => {
  // musicMatch and the helper it uses, taken from VanaSync.tsx as they are
  const screen = fs.readFileSync(path.join(folder, 'VanaSync.tsx'), 'utf8');
  const cut = (from, to) => { const at = screen.indexOf(from); assert.ok(at >= 0, from); return screen.slice(at, screen.indexOf(to, at) + to.length); };
  const code = cut('const number = ', ';\n') + cut('function musicMatch(', '\n}\n') + 'exports.musicMatch = musicMatch;';
  const out = {};
  new Function('exports', ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(out);
  const found = (t, text) => out.musicMatch(t, text.trim().split(/\s+/));
  assert.equal(OLD.length, 70);
  for (const [id, title, artist] of OLD) {
    const t = songs.find(t => t.id === id);
    if (title !== null) { assert.notEqual(t.title, title); assert.ok(found(t, title), title); }
    if (artist !== null) { assert.notEqual(t.artist, artist); assert.ok(found(t, artist), t.title + ': ' + artist); }
    assert.ok(found(t, t.title) && found(t, t.artist) && found(t, t.album), t.title);
    assert.ok(!(t.aliases || []).includes(t.title), t.title);                 // an alias is an older name, not the title again
  }
  // by the words that left the titles, and by the new ones
  const hits = text => songs.filter(t => found(t, text)).map(t => t.title);
  assert.deepEqual(hits('puppetmaster'), ['Strings Attached']);
  assert.deepEqual(hits('corsair'), ['Loaded Dice']);                           // not the Vana After Hours recording
  assert.equal(hits('vana after hours').length, 14);
  assert.deepEqual(hits('vol. xx'), ['The First Experiment (Origin Story)', 'The Second Experiment (Solo Battle)',
    'The Third Experiment (Party Battle)', 'The Fourth Experiment (Alliance Battle)']);
  assert.deepEqual(hits('linkshell calls'), ['One Blade Out', 'Close the Chain', 'When the Third Horn Sounds']);
  assert.deepEqual(hits('the first experiment'), ['The First Experiment (Origin Story)']);
  assert.deepEqual(hits('call14'), ['{No more MP!} <call14>']);
  assert.equal(hits('the dunes').length, 6);
});

test('The Dunes: album A008, six songs in J’s order, all in Radio, one cover', () => {
  const album = albums.find(a => a.info.albumId === 'A008');
  const cover = path.join(media, 'A008', 'cover.webp');
  assert.equal(albums.filter(a => a.info.albumId === 'A008' || /dunes/i.test(a.info.album)).length, 1);
  assert.deepEqual([album.info.album, album.info.artist, album.info.art], ['The Dunes', 'J-NULL × NØX', cover]);
  // J's manifest: display title and sha256 of each MP3
  const DUNES = [['{Party} {Do you need it?}', '6d316b90f3f40ebd07b41d7d24f18d02c51189f26a5d6d0606d3978655a3f315'],
    ['Back to {Camp}', 'fbb28aeb7562ef03734a42838fd4c78b2a8c86f4546a5351cdc67d8d96302807'],
    ['{No more MP!} <call14>', '98e8e0492ec3c488ba42eab403249726ba87616a99ab5a256e20a1338a4cc6bf'],
    ['{Magicked Skull} {Can I have it?}', '0c4cf770397420412be886c8865e339d583669a8b88d66df168f1d5714c06008'],
    ['{Raise} {please}', '92f0771382432e3234864646a1ad7b9894acc66606911412d414419ad840ba32'],
    ['300 TNL {Just for a short time is fine.} (Camp Take)', '80dbb921fdea685c4632e40deebdfa07d9553d1aff54f111e875f16d5ad7c49d']];
  assert.deepEqual(album.tracks.map(t => [t.no, t.title, t.artist]), DUNES.map(([title], i) => [i+1, title, 'J-NULL × NØX']));
  album.tracks.forEach((t,i) => {
    assert.equal(t.source, path.join(media, 'A008', String(t.no).padStart(2,'0') + '.mp3'), t.title);
    assert.equal(hash(fs.readFileSync(t.source)), DUNES[i][1], t.title);
    assert.equal(t.id, DUNES[i][1].slice(0,32), t.title);
    assert.deepEqual([t.album, t.albumId, t.role, t.radio, t.art, t.bonus, t.section], ['The Dunes', 'A008', 'song', true, cover, undefined, undefined], t.title);
  });
  assert.deepEqual(fs.readdirSync(path.join(media, 'A008')).sort(), ['01.mp3', '02.mp3', '03.mp3', '04.mp3', '05.mp3', '06.mp3', 'cover.webp']);
  assert.equal(hash(fs.readFileSync(cover)), '663424c2073157a29e490378fee6c8fee78ac370f4dadb55cf4776a26b932fec');   // J's file
  // it plays in order to the end, and Radio has all six once
  const loads = [];
  const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(t){loads.push(t.id);} }), ()=>{}, ()=>{});
  s.restore({});
  const ids = album.tracks.map(t => t.id);
  s.start('Album', ids);
  for (const id of ids) { assert.deepEqual([s.current.id, s.current.art], [id, cover]); s.next(true); }
  assert.deepEqual(loads, ids);
  assert.deepEqual(s.pool.filter(id => ids.includes(id)), ids);
  s.dispose();
});

test('Battle Themes: seven volumes in order, Vol. VI before Vol. XX; Vol. XX leads with its bonus track; two volumes have their own cover', () => {
  const album = albums.find(a => a.info.albumId === 'G001');
  const cover = path.join(media, 'G001', 'cover.webp');
  // the collection keeps its name, its cover and its place; its rows name their volume
  assert.deepEqual([album.info.album, album.info.art, album.tracks.length], ['Melodies of Forever — Battle Themes', cover, 23]);
  assert.equal(hash(fs.readFileSync(cover)), '0177cddbe8808797699ff3591893b2a737504167dfd6b8e3214528cf5495e51c');   // as released
  const headings = [];
  for (const t of album.tracks) if (headings.at(-1)?.[0] !== t.section) headings.push([t.section, 1]); else headings.at(-1)[1]++;
  assert.deepEqual(headings, [['Vol. I', 3], ['Special Battle Theme', 1], ['Vol. II', 3], ['Vol. III', 3], ['Vol. IV', 3], ['Vol. V', 3],
    ['Vol. VI — The Linkshell Calls', 3], ['Vol. XX', 4]]);
  for (const t of album.tracks) assert.equal(t.album, t.section === 'Special Battle Theme' ? 'Melodies of Forever — Battle Themes'
    : 'Melodies of Forever: Battle Themes ' + t.section, t.title);
  // Vol. VI — The Linkshell Calls: Solo, Party, Alliance, with the bare titles J asked for
  assert.deepEqual(album.tracks.slice(16, 19).map(t => [t.no, t.id, t.title, t.artist]), [[21, VI[0], 'One Blade Out', 'J-NULL × NØX'],
    [22, VI[1], 'Close the Chain', 'J-NULL × NØX'], [23, VI[2], 'When the Third Horn Sounds', 'J-NULL × NØX']]);
  // Vol. XX: exactly four entries, the bonus first; its three themes are the recordings they always were
  assert.deepEqual(album.tracks.slice(19).map(t => [t.no, t.id, t.title, t.bonus === true]), [
    [20, XX[0], 'The First Experiment (Origin Story)', true], [17, XX[1], 'The Second Experiment (Solo Battle)', false],
    [18, XX[2], 'The Third Experiment (Party Battle)', false], [19, XX[3], 'The Fourth Experiment (Alliance Battle)', false]]);
  // no song was renumbered to change the order (J): a number is the PC catalog's and names the file, the list's
  // order is the page's order
  assert.deepEqual(album.tracks.map(t => t.no), [...Array.from({length:16}, (_,n) => n+1), 21, 22, 23, 20, 17, 18, 19]);
  assert.equal(songs.filter(t => /experiment/i.test(t.title)).length, 4);
  assert.deepEqual(songs.filter(t => t.bonus).map(t => t.id), ['95633ad87e248fb2128eb0aea21cd6bb', XX[0]]);      // XP FARMING and this one
  assert.ok(!/bonus/i.test(album.tracks[19].title));
  // a file is named by its song's number: the older 19 did not move, the four new ones follow
  const file = n => path.join(media, 'G001', String(n).padStart(2,'0') + '.mp3');
  assert.deepEqual(album.tracks.map(t => t.source), album.tracks.map(t => file(t.no)));
  const SHA = { 20: '1142a2df610662628fafe558647c4f4e01997b5f0544cb5737919165062563dd', 21: '2c61edc3579de86bc1c2fac46c852337de67fa1c5e088f3cf105b0926dcd65ab',
    22: '0733747fb0dfcc5660e0e290df3248f2a058ee1fcf967381cb2203f8cd59987a', 23: 'a3c76d99ec204d8805fde04fe87ad0688b10d87fced7dd1d6d19d5346bc1034b' };
  for (const [n, digest] of Object.entries(SHA)) assert.equal(hash(fs.readFileSync(file(n))), digest, n);         // the handoffs' bytes
  assert.deepEqual(fs.readdirSync(path.join(media, 'G001')).sort(),
    [...Array.from({length:23}, (_,i) => String(i+1).padStart(2,'0') + '.mp3'), 'cover.webp', 'profile-5.webp', 'profile-6.webp'].sort());
  // covers: Vol. XX's four rows and Vol. VI's three show their volume's; every other row shows the collection's
  assert.deepEqual(album.tracks.map(t => t.art), [...Array(16).fill(cover), ...Array(3).fill(coverVI), ...Array(4).fill(coverXX)]);
  assert.equal(hash(fs.readFileSync(coverXX)), '1aebfef7918f9db665ff24224b1bace65ac2667199108d65731fecf7a1863f28');   // J's PNG as lossless WebP
  assert.equal(hash(fs.readFileSync(coverVI)), '80fa9d9626d2c9295f066c97a6b9a6a4c0e9ba6708a7012f552db84a9bdd4a2a');   // J's file
  // what plays is what the player shows: Vol. V -> Vol. VI -> Vol. XX's bonus -> its themes -> another collection
  const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(){} }), ()=>{}, ()=>{});
  s.restore({});
  s.start('Album', album.tracks.map(t => t.id), 15);
  const seen = [];
  for (let i = 0; i < 8; i++) { seen.push([s.current.no, s.current.art, s.current.album]); s.next(true); }
  assert.deepEqual(seen.map(r => r[1]), [cover, coverVI, coverVI, coverVI, coverXX, coverXX, coverXX, coverXX]);
  assert.deepEqual([seen[0][2], seen[1][2], seen[4][2]], ['Melodies of Forever: Battle Themes Vol. V',
    'Melodies of Forever: Battle Themes Vol. VI — The Linkshell Calls', 'Melodies of Forever: Battle Themes Vol. XX']);
  s.start('Album', [rows.A008[0].id, XX[0], rows.G001[0].id]);
  assert.equal(s.current.art, path.join(media, 'A008', 'cover.webp'));
  s.next(true); assert.equal(s.current.art, coverXX);
  s.next(true); assert.equal(s.current.art, cover);
  // the game's music is never in Radio: not the new volume, and not the bonus track
  assert.ok(album.tracks.every(t => t.radio === false));
  assert.ok(![...VI, ...XX].some(id => s.pool.includes(id)));
  // a listener who saved one of the older themes still has it: ids are what is saved, and they did not change
  s.restore({ favorites: [XX[1]], playlist: [XX[3], XX[3]], history: [XX[2]] });
  assert.deepEqual([s.prefs.favorites, s.prefs.playlist, s.prefs.history], [[XX[1]], [XX[3], XX[3]], [XX[2]]]);
  s.dispose();
});

// ---------- (2026-12-27) NØX's editorial decisions on 0.19.0 ----------
const {musicLabel, collectionQueue} = moduleFor('catalog');
test('NØX’s decisions: one label form, settled duo credits, and the bonus out of Play all and Shuffle', () => {
  const by = id => catalog.find(t => t.id.startsWith(id));
  assert.equal(musicLabel(by('ceaa3fc9')), 'NØX – LINK//HEART | VANA AFTER HOURS');
  assert.equal(musicLabel(by('725d73fa')), 'J-NULL × NØX – The Fourth Experiment (Alliance Battle) | Melodies of Forever: Battle Themes Vol. XX');
  assert.equal(musicLabel(by('98e8e049')), 'J-NULL × NØX – {No more MP!} <call14> | The Dunes');
  assert.equal(musicLabel(undefined), '');
  // no older spelling is shown any more; it still finds the song. Other artists keep their own names.
  for (const t of catalog) assert.ok(!/NOX|and Nox/.test(t.artist), t.title + ': ' + t.artist);
  for (const id of ['95633ad8','9c66b793','637919e3','8996907e','f98c00e8','a81fc81a','f6cd2a40','7018a3e6','13039e24'])
    assert.ok(by(id).artist === 'J-NULL × NØX' && by(id).aliases.some(a => /^J-NULL [×&] NOX$/.test(a)), by(id).title);
  assert.ok(by('e50fabfc').artist === 'DISSØNANCE' && by('e50fabfc').aliases.includes('J-NULL × NOX'));
  assert.deepEqual(rows.L001.map(t => t.artist), ['JØ','JØ','JØ','JO (jnull)','J-NULL × NØX','J-NULL × NØX','Hurami','JØ','J-NULL × NØX','Kaza','JØ']);
  // decision 4: the two songs without an approved master are not in the Resonance album
  assert.ok(rows.A001.length === 12 && !rows.A001.some(t => /Dolph-In|Plume/.test(t.title)));
  // decision 6: only the Vol. XX bonus is manual; XP FARMING stays in its album's queue
  assert.deepEqual(catalog.filter(t => t.manual).map(t => t.id), [XX[0]]);
  const queue = collectionQueue(rows.G001);
  assert.equal(queue.length, 22);
  assert.deepEqual(queue, rows.G001.map(t => t.id).filter(id => id !== XX[0]));
  assert.equal(collectionQueue(rows.A001).length, 12);
  for (const shuffle of [false, true]) {
    const heard = new Set();
    const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(t){heard.add(t.id);} }), ()=>{}, ()=>{});
    s.restore({shuffle});
    s.start('Album', queue);
    for (let i = 0; i < 60; i++) s.next(false);
    assert.ok(heard.size > 1 && !heard.has(XX[0]), 'shuffle ' + shuffle);
    // picked by itself, and from the listener's own list, it plays
    s.start('Album', [XX[0]]); assert.equal(s.current.id, XX[0]);
    s.edit('playlist', XX[0]); s.edit('playlist', XX[1]);
    s.start('Playlist', s.prefs.playlist, 0, true); assert.equal(s.current.id, XX[0]);
    assert.ok(!s.pool.includes(XX[0]));
    s.dispose();
  }
});

// (2026-12-27, J-NULL and NØX's Boss Chronicles Vol. 01 delivery) the PC player's boss themes, playable here when picked
test('Boss Chronicles Vol. 01 plays in order with its cover and is never on Radio', () => {
  const album = albums.find(a => a.info.albumId === 'A009'), ids = album.tracks.map(t => t.id);
  assert.equal(hash(fs.readFileSync(album.info.art)), 'e1de6cb9d1c5c8c9843c706320e1f704a68dd496440758e115dea1df6847ad65');   // J's 512 x 512 PNG, without loss
  album.tracks.forEach((t,i) => {
    assert.equal(t.source, path.join(media, 'A009', `0${i+1}.mp3`));
    assert.equal(hash(fs.readFileSync(t.source)).slice(0,32), t.id, t.title);
    assert.deepEqual([t.album, t.artist, t.role, t.radio], [album.info.album, 'J-NULL × NØX', 'song', false], t.title);
  });
  const loads = [];
  const s = new Session(catalog, () => ({ volume(){},stop(){},dispose(){},load(t){loads.push(t.id);} }), ()=>{}, ()=>{});
  s.restore({ exclude: [ids[0]] });                       // whatever a listener saved: excluded, included again
  s.edit('exclude', ids[0]);
  assert.ok(!s.pool.some(id => ids.includes(id)));
  s.edit('playlist', ids[2]);                              // but a playlist takes it
  assert.deepEqual(s.prefs.playlist, [ids[2]]);
  s.start('Album', ids);
  for (let i = 1; i < ids.length; i++) s.next(true);
  assert.deepEqual(loads, ids);
  s.dispose();
});
