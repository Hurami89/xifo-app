// Run with node --test tests/offline-shell.test.cjs. No browser or network required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scope = 'https://test.invalid/app/';
function worker() {
  const handlers = {};
  // CacheStorage checks caches in creation order, including the previous release
  // kept to support still-open windows. Both releases use the same page URLs.
  const shells = new Map(['old', 'current'].map(version => ['xifo-shell-' + version, new Map([
    [scope, version], [scope + 'index.html', version],
    [scope + 'manifest.json', version + ' manifest'],
    [scope + version + '.js', version + ' code'],
  ])]));
  const caches = {
    async match(input, {cacheName, ignoreSearch} = {}) {
      const url = new URL(input.url || input);
      if (ignoreSearch) url.search = '';
      for (const [name, files] of shells) {
        if ((!cacheName || cacheName === name) && files.has(url.href)) return files.get(url.href);
      }
    },
  };
  const self = {
    registration: {scope}, location: new URL(scope),
    addEventListener(type, handler) { handlers[type] = handler; },
  };
  const source = fs.readFileSync(path.join(__dirname, '../scripts/sw.template.js'), 'utf8')
    .replace('__VERSION__', 'current').replace('__CORE__', '["./","index.html","manifest.json","current.js"]')
    .replace('__IMAGES__', '[]').replace('__MEDIA__', '[]');
  let online = false;
  const fetch = async () => {
    if (!online) throw Error('offline');
    return {ok:true, body:'newer release'};
  };
  vm.runInNewContext(source, {URL, self, caches, fetch, setTimeout:()=>{}});
  function get(route, mode = 'navigate', method = 'GET') {
    const request = {url:new URL(route, scope).href, method, mode, headers:new Headers()};
    let response;
    handlers.fetch({request, respondWith(r) { response = r; }});
    return response;
  }
  return {get, connect() { online = true; }};
}

test('An installed app reopens the current Play menu offline after updating', async () => {
  const w = worker();
  assert.equal(await w.get('./'), 'current');
  assert.equal(await w.get('index.html?installed=1'), 'current');
  assert.equal(await w.get('manifest.json', 'cors'), 'current manifest');
  assert.equal(await w.get('current.js', 'cors'), 'current code');
  assert.equal(await w.get('old.js', 'cors'), 'old code');
  w.connect();
  assert.equal((await w.get('./')).body, 'newer release');
});

test('The offline worker leaves paired stable requests to the Hub', () => {
  const w = worker();
  assert.equal(w.get('/armory/api/stable?char=Rider', 'cors'), undefined);
  assert.equal(w.get('/armory/api/stable/wish', 'cors', 'POST'), undefined);
});
