// node tools/test_market_pending.js from the app root. Exercises both routes with synthetic cards.
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict');
const js = ts.transpileModule(fs.readFileSync('src/MarketScreen.tsx', 'utf8'), {
  compilerOptions: { module: 'commonjs', jsx: 'react', target: 'es2020', esModuleInterop: true }
}).outputText;
const stubs = {
  react: { useMemo: f => f(), useEffect() {}, useState: v => [v, () => {}], useRef: v => ({ current: v }),
    createElement: (type, props, ...children) => ({ type, props, children }) },
  'react-native': { Platform: { OS: 'web' }, StyleSheet: { create: v => v }, Pressable: 'Pressable' },
  './ui': { C: { btnGrad: [0, 1] }, F: {} }, './armory': {}, './MeScreen': {}, './store': { LINKS: {} },
  './crafting/engine': { itemName: String }
};
const mod = { exports: {} };
new Function('require', 'module', 'exports', js + '\nexports.SellYours = SellYours;')(n => stubs[n], mod, mod.exports);
const { default: MarketScreen, SellYours, availableStacks } = mod.exports;
const m = { items: { 1: [1, 1], 2: [12, 1] }, names: {}, on: [], sold: [], fees: {} };
const inv = 'Inventory';
const bag = (name, id, counts) => ({ bag: name, items: counts.map(n => [id, n, 'Sample', 0]) });
const card = (...bags) => ({ name: 'Test', bags, gil: 10000 });
const sale = (item, stack = 0, count = 1, bag = inv, char = 'Test') =>
  ({ char, market: { buys: [], sells: [{ item, stack, count, bag, price: 100 }] } });
const nodes = node => Array.isArray(node) ? node.flatMap(nodes) : node?.children ? [node, ...nodes(node.children)] : [];
let passed = 0;
function check(actual, expected, why) { assert.deepEqual(actual, expected, why); passed++; }
for (const [id, stack, size] of [[1, 0, 1], [2, 1, 12]]) {
  const c = card(bag(inv, id, [size, size]));
  const pending = [sale(id, stack)];
  const tree = MarketScreen({ side: 'bags', cards: [c], market: m, pending, paired: true });
  const rows = nodes(tree).filter(x => x.type === 'Pressable' && !x.props.disabled);
  check(rows.map(x => x.props.accessibilityLabel), ['Sample, ' + size], 'My bags keeps the other copy or stack available');
  const stacks = availableStacks(c, pending, m);
  const panel = nodes(SellYours({ c, id, m, stacks, pending, free: 1000 })).find(x => x.type?.name === 'SellPanel');
  check(panel?.props.s.count, size, 'Sell yours offers exactly the same remaining stock');
}
const c = card(bag(inv, 2, [12, 12, 6]), bag('Storage', 2, [12]), bag(inv, 1, [1, 1]), bag('XITrove', 2, [36]));
const before = JSON.stringify(c);
const left = (...pending) => availableStacks(c, pending, m).map(s => [s.bag, s.id, s.count, s.full]);
check(left(sale(2, 1), sale(2, 0, 2), sale(2, 1, 1, inv, 'Other'), sale(1), sale(2, 1, 2, 'XITrove')),
  [[inv, 2, 16, 0], ['Storage', 2, 12, 1], [inv, 1, 1, 0], ['XITrove', 2, 12, 1]],
  'queue order, other characters, separate bags, equal names with different IDs and pooled Trove stock');
check(left(sale(2, 0, 2))[0], [inv, 2, 28, 0], 'two singles use the two largest slots in succession');
check(left(sale(2, 1, 2))[0], [inv, 2, 6, 0], 'two full stack listings keep the partial slot');
check(left(sale(1, 0, 3))[2], [inv, 1, 0, 0], 'pending quantity cannot make a count negative');
check(JSON.stringify(c), before, 'cached card is not modified');
const part = card(bag(inv, 2, [6, 6]));
check(availableStacks(part, [], m)[0].full, 0, 'two partial slots do not make a sellable stack');
const worn = card({ bag: inv, items: [[1, 1, 'Sample', 1], [1, 1, 'Sample', 0], [1, 1, 'Sample', 0]] });
check(availableStacks(worn, [sale(1)], m).map(s => [!!s.worn, s.count]), [[true, 1], [false, 1]], 'equipped copies stay separate');
check(availableStacks({ name: 'Test', craft: { bags: [[2, 24]] } }, [sale(2, 1, 1, 'Carried')], m)[0].count, 12, 'legacy carried bag');
console.log('Market pending sales: ' + passed + ' passed');
