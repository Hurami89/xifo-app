// Checks of the shared tackle box's arithmetic (src/fishing/tackle.ts).
//   node scripts/test-tackle.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tackle-'));
const opts = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } };
fs.writeFileSync(path.join(tmp, 'tackle.js'), ts.transpileModule(fs.readFileSync(path.join(root, 'src/fishing/tackle.ts'), 'utf8'), opts).outputText);
const TK = require(path.join(tmp, 'tackle.js'));

let checks = 0;
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const ok = (cond, what) => { checks += 1; if (!cond) { console.error('FAILED: ' + what); process.exitCode = 1; } };

// a stand-in for xiforever.com: one box, a change counts once
const hub = { bait: {}, ids: new Set() };
const change = (id, delta) => {
  if (!hub.ids.has(id)) {
    hub.ids.add(id);
    for (const [k, n] of Object.entries(delta)) { const left = Math.max(0, (hub.bait[k] || 0) + n); if (left) hub.bait[k] = left; else delete hub.bait[k]; }
  }
  return { ...hub.bait };
};
// one device: its stock, what it last heard, and a sync step (drop = the answer never arrives)
const device = (bait) => ({ bait, base: null, out: null, n: 0 });
const sync = (d, name, drop) => {
  if (!d.out) {
    const delta = TK.unsent(d.bait, d.base || {}, null);
    if (Object.keys(delta).length || !d.base) d.out = { id: name + (++d.n), delta };
  }
  const answer = d.out ? change(d.out.id, d.out.delta) : { ...hub.bait };
  if (drop) return;
  d.bait = TK.afterAnswer(d.bait, d.base || {}, d.out ? d.out.delta : null, answer);
  d.base = answer;
  d.out = null;
};

ok(same(TK.unsent({ a: 5, b: 1 }, { a: 7 }, null), { a: -2, b: 1 }), 'unsent: used 2, bought 1');
ok(same(TK.unsent({ a: 5 }, { a: 7 }, { a: -2 }), {}), 'unsent: a change on its way is not counted again');
ok(same(TK.afterAnswer({ a: 1 }, { a: 4 }, null, { a: 0 }), {}), 'never below zero, and nothing left is not listed');

// Hasuko's case: the PC has the starter worms and buys a lure; the phone has its own starter worms
const pc = device({ worm: 20 }), phone = device({ worm: 20, paste: 10 });
sync(pc, 'pc');
pc.bait.lure = 1;                     // bought on the PC
sync(pc, 'pc');
sync(phone, 'ph');
ok(same(phone.bait, { worm: 40, paste: 10, lure: 1 }), 'the phone gets the lure and both stocks: ' + JSON.stringify(phone.bait));
sync(pc, 'pc');
ok(same(pc.bait, phone.bait), 'both devices show the same box');

// the phone fishes 6 worms away, the PC buys 12 paste; then both sync
phone.bait.worm -= 6;
pc.bait.paste += 12;
sync(phone, 'ph'); sync(pc, 'pc'); sync(phone, 'ph');
ok(same(pc.bait, { worm: 34, paste: 22, lure: 1 }) && same(pc.bait, phone.bait), 'used on one, bought on the other: ' + JSON.stringify(pc.bait));

// an answer that never arrives: the change is sent again and still counts once; what happened meanwhile is kept
pc.bait.worm -= 4;
sync(pc, 'pc', true);                 // sent, no answer
pc.bait.worm -= 1;                    // one more used while waiting
sync(pc, 'pc');                       // the same change again, then the answer
ok(pc.bait.worm === 29 && hub.bait.worm === 30, 'sent twice, counted once; the later use is still on the device: ' + pc.bait.worm + ' / ' + hub.bait.worm);
sync(pc, 'pc');
ok(hub.bait.worm === 29 && pc.bait.worm === 29, 'and goes out with the next change');

// both devices use the last bait at once: the box ends at zero, not below
const last = hub.bait.worm;
pc.bait.worm -= last; phone.bait.worm -= last;
sync(pc, 'pc'); sync(phone, 'ph'); sync(pc, 'pc');
ok(!('worm' in hub.bait) && !('worm' in pc.bait) && !('worm' in phone.bait), 'used up on two devices at once: none left, never negative');

// a new device with nothing: it creates no stock and takes the box
const tablet = device({});
sync(tablet, 'tb');
ok(same(tablet.bait, hub.bait) && tablet.base !== null, 'a new device takes the box as it is');

console.log(process.exitCode ? 'FAILED' : `ok (${checks} checks)`);
