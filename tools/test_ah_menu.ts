import { AH_MENU, ahPage, ahRows, gearLine, menuCats, salesOf } from '../src/MarketScreen';
let n = 0, bad = 0;
const ok = (c: boolean, m: string) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const m: any = { at: 1, fees: {}, news: [], mine: [], sales: [], items: {},
  on: [[16535, 0, 500, 2], [12448, 0, 900, 1], [4096, 1, 300, 5], [13000, 0, 50, 1], [12449, 0, 100, 1]],
  sold: [[16535, 0, 450, 10]], names: { '16535': 'Bronze Sword', '12448': 'Bronze Cap', '4096': 'Fire Crystal', '13000': 'Mystery', '12449': 'Brass Cap' },
  info: { '16535': [3, 1, 0x3FFFF], '12448': [17, 20, 0b1000001], '4096': [35, 0, 0], '12449': [17, 11, 1] },
  hist: [[16535, 0, 450, 10], [16535, 0, 480, 30], [16535, 1, 999, 40], [4096, 1, 300, 5]], stats: { '12448': 'DEF 2' } };
const cats = AH_MENU.flatMap((g) => g.cats.map(([id]) => id));
ok(new Set(cats).size === cats.length, 'no category twice in the menu');
ok(cats.length === 63 && !cats.includes(27) && !cats.includes(45), '63 categories (27 unused, 45 Geomancy is later than the era)');
ok(menuCats(-1, 0) === null, 'All = no filter');
ok(menuCats(1, 0)!.length === 11 && menuCats(1, 17)!.join() === '17', 'Armor = 11 categories, Head = one');
ok(menuCats(1, 3)!.length === 11, 'a category of another group falls back to the whole group');
ok(ahRows(m, '').length === 5, 'everything without a menu choice');
ok(ahRows(m, '', menuCats(1, 17)).map((r) => r.name).join() === 'Brass Cap,Bronze Cap', 'Head: by level (11 before 20)');
ok(ahRows(m, '', menuCats(0, 0)).map((r) => r.id).join() === '16535', 'Weapons: the sword');
ok(ahRows(m, 'cap', menuCats(0, 0)).length === 0 && ahRows(m, 'brass', menuCats(1, 0)).length === 1, 'search inside a category');
ok(ahRows(m, '', menuCats(7, 0))[0].stack === 1, 'Crystals: the stack line');
const old = { ...m, info: undefined };
ok(ahRows(old, '', menuCats(1, 17)).length === 5, 'an older launcher (no info): the menu does not hide anything');
ok(gearLine(1, 0x3FFFF) === 'Lv.1 All jobs' && gearLine(20, 0b1000001) === 'Lv.20 WAR PLD' && gearLine(0, 5) === '', 'the gear line');
ok(salesOf(m, 16535, 0).map((r) => r[0]).join() === '480,450', 'last sales newest first, this stack kind only');
ok(salesOf(old && { ...old, hist: undefined }, 16535, 0).length === 0, 'no history: nothing');
const large = { ...m, on: [], names: {}, info: {} } as any;
for (let i = 0; i < 401; i++) {
  large.on.push([10000 + i, 0, 100, 1]);
  large.names[10000 + i] = 'Body ' + i;
  large.info[10000 + i] = [18, i % 75 + 1, 1];
}
large.on.push([10400, 1, 1200, 1], [16535, 0, 500, 2]);
large.names[16535] = 'Sword';
large.info[16535] = [3, 1, 1];
const body = ahRows(large, '', menuCats(1, 18));
const kote = { ...m, on: [[13952, 0, 930000, 1], [14986, 0, 42, 1]], info: {13952: [19, 34, 6146], 14986: [19, 34, 6146]},
  names: {13952: 'Ochiudos Kote', 14986: 'Ochimusha Kote'} } as any;
for (const query of ['O. Kote', 'o.kote', 'okote', "Ochiudo's Kote", 'Ochiudo’s Kote']) {
  ok(ahRows(kote, query, menuCats(1, 19)).map(r => r.id).join() === '13952', query + ' in Hands');
}
ok(ahRows(kote, 'O. Kote', menuCats(1, 18)).length === 0, 'aliases do not bypass the selected category');
ok(ahRows({ ...kote, on: [] }, 'O. Kote').length === 0, 'an alias never invents stock');
const parts = [0, 1, 2].map((i) => ahPage(body, i));
ok(parts.map((p) => p.rows.length).join() === '200,200,2', 'Body page sizes exclude other categories');
ok(parts.every((p, i) => p.page === i && p.pages === 3), 'three pages of Body results');
ok(parts.flatMap((p) => p.rows).every((r, i) => r === body[i]), 'all rows in order, including singles and stacks');
ok(ahPage(body.slice(0, 400), 2).page === 1, 'refresh clamps a missing last page without an extra page');
ok(ahPage(ahRows(large, 'sword'), 2).rows[0]?.id === 16535, 'a single search result is always visible');
ok(ahPage([], 2).rows.length === 0 && ahPage([], 2).page === 0, 'empty results');
console.log(`ah menu: ${n - bad} passed, ${bad} failed`);
