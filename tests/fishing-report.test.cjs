// Phone report tests with a fake transport. No real account, game or network.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');

function harness(replies) {
  const calls = [];
  const service = {
    LINKS: { website: 'https://test.invalid' },
    getJSON: async (key, fallback) => key === 'armory.phone' ? 'a'.repeat(32) : fallback,
  };
  const fetch = async (url, init) => {
    assert.equal(url, service.LINKS.website + '/armory/api/fish');
    calls.push(JSON.parse(init.body));
    const [status, data] = replies.shift();
    return { status, ok: status === 200, json: async () => JSON.parse(data) };
  };
  const file = path.join(__dirname, '../src/armory.ts');
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const out = {};
  new Function('exports', 'require', 'fetch', js)(out, id => id === './store' ? service : {}, fetch);
  return { calls, send: out.sendReport };
}

function report() {
  return { id: 'test-batch', char: 'Angler', skill: 4, gil: 5, gilFound: 20,
    catches: [{ item: 4401, count: 1600, name: 'Moat Carp' }], bait: [{ item: 17396, count: 10451 }] };
}

test('offline catches and bait survive the older service row limits and retry with one ID', async () => {
  const { send, calls } = harness([[502, '<html>Bad gateway</html>'], [200, '{"ok":true,"again":true}']]);
  const original = report();
  const failed = await send(original);
  assert.match(failed.error, /502/);
  assert.ok(!failed.ok);
  assert.equal((await send(original)).again, true);
  assert.deepEqual(original, report());
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(calls[0].id, original.id);
  assert.deepEqual(calls[0].catches.map(c => c.count), [999, 601]);
  assert.deepEqual(calls[0].bait.map(c => c.count), [9999, 452]);
  assert.equal(calls[0].gilFound, 20);
});

test('over-limit payload never sends a partial batch', async () => {
  const { send, calls } = harness([[200, '{"ok":true}']]);
  const payload = report();
  payload.catches[0].count = 300 * 999 + 1;
  assert.ok((await send(payload)).error);
  assert.equal(calls.length, 0);
});

test('a failed HTTP status cannot acknowledge a stored sale even if the body says ok', async () => {
  const { send, calls } = harness([[502, '{"ok":true}'], [200, '{"ok":true}']]);
  const sale = { ...report(), catches: [], bait: [], craft: { earned: 650 } };
  assert.ok(!(await send(sale)).ok);
  assert.ok((await send(sale)).ok);
  assert.deepEqual(calls, [sale, sale]);
});

const screen = fs.readFileSync(path.join(__dirname, '../src/FishScreen.tsx'), 'utf8');
const sender = screen.slice(screen.indexOf('  const flush = useCallback'), screen.indexOf('// ------------------------------------------------------------------ the tackle box'));
function screenHarness(send, snapshot) {
  const state = { who: 'Angler', whoRef: { current: 'Angler' }, saveFor: { current: 'Angler' },
    sendingFor: { current: new Set() }, sent: [], pending: [], writes: 0, message: '', cards: [],
    saveRef: { current: { outbox: report(), ownedUsed: {}, unsent: { catches: { 4401: 4 }, skill: 0, gil: 0, gilFound: 0 } } } };
  const ctx = { ...state, useCallback: fn => fn, newId: () => 'next-report', E: { FISH: {} },
    me: async () => snapshot, setCards: cards => { state.cards = cards; },
    setPending: fn => { state.pending = typeof fn === 'function' ? fn(state.pending) : fn; },
    setSending: text => { state.message = text; },
    sendReport: async out => { state.sent.push(out); return send(out); },
    update: fn => { state.writes++; const s = structuredClone(state.saveRef.current); fn(s); state.saveRef.current = s; },
  };
  const js = ts.transpileModule(sender + '\nreturn flush;', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  state.flush = new Function(...Object.keys(ctx), js)(...Object.values(ctx));
  return state;
}

test('502 preserves old and new catches, then Send now drains both without re-queuing an imported batch', async () => {
  let failed = true;
  const f = screenHarness(out => failed ? { error: '502' } : { ok: true, again: out.id === 'test-batch' },
    { cards: [{ name: 'Angler' }], pending: [] });
  await f.flush();
  assert.deepEqual(f.saveRef.current.outbox, report());
  assert.equal(f.saveRef.current.unsent.catches[4401], 4);
  failed = false;
  await f.flush();
  assert.deepEqual(f.sent.map(r => r.id), ['test-batch', 'test-batch', 'next-report']);
  assert.equal(f.saveRef.current.outbox, null);
  assert.deepEqual(f.pending.map(r => r.count), [4]);
});

test('pending retry does not duplicate a batch, and an unreadable queue preserves its ID', async () => {
  const f = screenHarness(() => ({ ok: true, again: true }), { error: '502' });
  await f.flush();
  assert.deepEqual(f.saveRef.current.outbox, report());
  assert.deepEqual(f.pending, []);
  const queued = { id: 'test-batch', char: 'Angler', count: 1600 };
  const g = screenHarness(() => ({ ok: true, again: true }), { cards: [], pending: [queued] });
  g.saveRef.current.unsent.catches = {};
  await g.flush();
  assert.deepEqual(g.pending, [queued]);
  assert.equal(g.saveRef.current.outbox, null);
});

test('simultaneous sends and a late reply cannot write another character into the first save', async () => {
  let finish;
  const f = screenHarness(() => new Promise(resolve => { finish = resolve; }));
  const a = f.flush(), b = f.flush();
  assert.equal(f.sent.length, 1);
  f.whoRef.current = f.saveFor.current = 'Other';
  f.saveRef.current = { outbox: null, unsent: { catches: { 4401: 22 } } };
  f.message = '';
  finish({ ok: true });
  await Promise.all([a, b]);
  await f.flush();
  assert.equal(f.sent.length, 1);
  assert.equal(f.writes, 0);
  assert.equal(f.message, '');
  assert.equal(f.sendingFor.current.size, 0);
});
