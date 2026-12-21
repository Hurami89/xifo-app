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

test('All six music releases and the independent Launcher Collection have art and ordered track numbers', () => {
  assert.deepEqual(Object.fromEntries(albums.map(a => [a.info.albumId, a.tracks.length])),
    {A001:12, A002:10, A003:8, A004:1, A005:12, A006:3, L001:11});
  assert.equal(new Set(albums.map(a => a.info.art)).size, 7);
  for (const {info,tracks} of albums) {
    assert.ok(info.art && fs.statSync(info.art).size > 0);
    tracks.forEach((song,i) => {
      assert.equal(song.albumId, info.albumId);
      assert.equal(song.no, i+1);
      assert.ok(song.art && song.artist && song.title && song.radio);
    });
  }
  assert.equal(rows.A001[11].bonus, true);
  assert.ok(rows.A002[0].aliases.includes('Straight Outta Jeuno'));
  assert.equal(rows.A003[5].version, 'V3');
  assert.ok(rows.A003.every(t => t.artist === 'DISSØNANCE'));
  assert.equal(rows.L001.find(t => t.sourceId === 'windurst_theme').artist, 'Kaza');
  assert.equal(rows.L001.find(t => t.sourceId === 'vows_eternal_vows').artist, 'Hurami');
});

test('Stable IDs, distinct MP3s and no duplicated launcher replacements', () => {
  const digests = new Set();
  assert.equal(new Set(catalog.map(t => t.id)).size, 66);
  for (const t of catalog) {
    const digest = hash(fs.readFileSync(t.source));
    assert.ok(!digests.has(digest), t.title);
    digests.add(digest);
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
  assert.equal(songs.length,57);
  assert.equal(spots.length,8);
  assert.equal(episodes.length,1);
  assert.ok([...spots, ...episodes].every(t=>!t.radio));
  assert.deepEqual(s.pool,songs.filter(t=>t.id!==old).map(t=>t.id));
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
