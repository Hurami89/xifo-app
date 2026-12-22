// node tools/test_market_catalog.js [fixture.json] from the app root.
// Optional input is the market from the kit test_market_catalog.stocked() after its hub round trip.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const ts = require('typescript');
const stubs = {
  react: {}, 'react-native': { Platform: { OS: 'web' }, StyleSheet: { create: v => v } },
  './ui': { C: {}, F: {} }, './armory': {}, './MeScreen': {}, './store': { LINKS: {} },
  './crafting/engine': { itemName: String }
};
const js = ts.transpileModule(fs.readFileSync('src/MarketScreen.tsx', 'utf8'), {
  compilerOptions: { module: 'commonjs', jsx: 'react', target: 'es2020', esModuleInterop: true }
}).outputText;
const screen = { exports: {} };
new Function('require', 'module', 'exports', js)(name => stubs[name], screen, screen.exports);
const { ahRows, ahPage, menuCats } = screen.exports;
const gear = [
  [13952, 19, 'Ochiudos Kote', 'O. Kote'],
  [14259, 20, 'Bastokan Subligar', 'Bastokan Subligar'],
  [15405, 20, 'Barons Slops', "Baron's Slops"]
];

function fixture() {
  const m = { on: [], sold: [], names: {}, info: {} };
  for (let id = 1; id <= 2000; id++) {
    m.on.push([id, 0, 100, 2], [id, 1, 100, 2]);
    m.names[id] = 'Stock ' + id;
    m.info[id] = [35, 0, 0];
  }
  for (const [id, category, name] of gear) {
    m.on.push([id, 0, 99000, 1]);
    m.names[id] = name;
    m.info[id] = [category, 34, 6146];
  }
  return m;
}

const market = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : fixture();
const all = ahRows(market, '');
assert.equal(all.length, 4003);
assert.equal(ahPage(all, 20).rows.length, 3);
const pages = Array.from({ length: 21 }, (_, i) => ahPage(all, i).rows).flat();
assert.equal(new Set(pages.map(r => r.id + ':' + r.stack)).size, 4003);
for (const [id, category, name, query] of gear) {
  const found = ahRows(market, query, menuCats(1, category));
  assert.deepEqual(found.map(r => [r.id, r.name, r.price, r.count]), [[id, name, 99000, 1]]);
  assert.equal(ahRows(market, query, menuCats(1, 18)).length, 0);
}
console.log('Market catalog passed. 4,003 offers across 21 pages, including all three scarce items.');
