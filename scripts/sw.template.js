// XIFO app offline support (xiforever.com/app, the Windows / Linux app and an installed browser app).
// Made by scripts/make-offline.js after `expo export --platform web`: it fills in the build's version and file lists
// below. Do not edit dist-web/sw.js; edit scripts/sw.template.js.
//
// What it keeps on this device:
//   core   - the page, the code, the fonts: saved when the service worker installs, so the app opens without internet
//   images - every picture of the app: saved in the background right after, and whenever one is shown
//   media  - music and sounds: saved when the player asks for all of it (Settings > Use offline), and each song
//            after it has played once online
// Online, the page itself always comes from xiforever.com first, so a new release shows up at once. Calls to the
// armory, the chat room and GitHub are never stored here: the app keeps what it needs from them itself.
'use strict';
const VERSION = '__VERSION__';
const CORE = __CORE__;
const IMAGES = __IMAGES__;
const MEDIA = __MEDIA__;            // [path, bytes]
const SHELL = 'xifo-shell-' + VERSION;
const PICS = 'xifo-images';         // shared by every version: asset names carry their own hash
const SOUND = 'xifo-media';
const META = 'xifo-meta';           // which shell versions are kept, newest first
const KEEP_SHELLS = 2;              // this version and the one before, so a page still open keeps its files
const BASE = new URL('./', self.registration.scope).pathname;  // /app/
const url = (p) => new URL(p, self.registration.scope).href;
const SKIP = [BASE + '3ds/'];       // the New 3DS guide has a life of its own

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // the page as it is now: reload so no older copy from the browser's own cache gets saved
    await cache.addAll(CORE.map((p) => new Request(url(p), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = (await caches.keys()).filter((n) => n.startsWith('xifo-shell-') && n !== SHELL);
    const order = await shellOrder();
    order.unshift(SHELL);
    const keep = new Set(order.slice(0, KEEP_SHELLS));
    await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
    await saveOrder([...keep]);
    await self.clients.claim();
    warmImages();                   // not awaited: it may take a while and the page should not wait for it
  })());
});

async function shellOrder() {
  try {
    const r = await (await caches.open(META)).match(url('__xifo_shells'));
    return r ? (await r.json()).filter((n) => n !== SHELL) : [];
  } catch { return []; }
}

async function saveOrder(list) {
  const cache = await caches.open(META);
  await cache.put(url('__xifo_shells'), new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
}

let warming = false;
async function warmImages() {
  if (warming) return;
  warming = true;
  try {
    const cache = await caches.open(PICS);
    const have = new Set((await cache.keys()).map((r) => r.url));
    for (const p of IMAGES) {
      const u = url(p);
      if (have.has(u)) continue;
      try {
        const r = await fetch(u, { cache: 'no-cache' });
        if (r.ok) await cache.put(u, r);
      } catch { break; }            // offline again: try next time
    }
  } finally { warming = false; }
}

const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return;
  if (SKIP.some((s) => u.pathname.startsWith(s))) return;
  if (req.mode === 'navigate') { event.respondWith(page(req, u)); return; }
  if (req.headers.has('range')) { event.respondWith(ranged(event, req, u)); return; }
  event.respondWith(file(req, u));
});

// The page: from xiforever.com when it answers within a few seconds, else the saved copy.
async function page(req, u) {
  try {
    const r = await Promise.race([fetch(req), timeout(6000)]);
    if (r.ok || r.status < 500) return r;
  } catch { /* offline: fall through */ }
  const saved = await savedFile(req, u) ||
    await caches.match(url('./'), { cacheName: SHELL }) || await caches.match(url('./'));
  return saved || new Response('<!doctype html><meta charset="utf-8"><title>XI: Forever Offline</title>' +
    '<body style="background:#0A1030;color:#e9ecf7;font-family:sans-serif;padding:2em">' +
    'XIFO needs the internet the first time it opens. After that it opens without it.</body>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function kind(path) {
  const e = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'opus', 'webm', 'mp4'].includes(e)) return SOUND;
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'avif'].includes(e)) return PICS;
  return SHELL;
}

// The previous release stays installed for already open windows. A search
// across all caches checks that older copy first, even for /app/ itself.
async function savedFile(req, u) {
  if (kind(u.pathname) === SHELL) {
    const current = await caches.match(req, { cacheName: SHELL, ignoreSearch: true });
    if (current) return current;
  }
  return caches.match(req, { ignoreSearch: true });
}

// Code, fonts, pictures: the saved copy when there is one (their names change when they change), else the network,
// and pictures and sounds fetched that way are kept for next time.
async function file(req, u) {
  const saved = await savedFile(req, u);
  if (saved) return saved;
  const r = await fetch(req);
  const where = kind(u.pathname);
  if (r.ok && r.status === 200 && where !== SHELL) {
    const copy = r.clone();
    caches.open(where).then((c) => c.put(u.href, copy)).catch(() => {});
  }
  return r;
}

// Audio players ask for parts of a file. A saved file answers any part; an unsaved one is passed to the network and,
// while online, fetched whole once in the background so it plays offline next time.
async function ranged(event, req, u) {
  const saved = await caches.match(u.href, { ignoreSearch: true });
  if (saved) return part(saved, req.headers.get('range'));
  const r = fetch(req);
  if (kind(u.pathname) === SOUND) event.waitUntil(r.then(() => fill(u.href)).catch(() => {}));
  return r;
}

const filling = new Set();
async function fill(href) {
  if (filling.has(href) || filling.size >= 2) return;
  filling.add(href);
  try {
    const r = await fetch(href, { cache: 'no-cache' });
    if (r.ok && r.status === 200) await (await caches.open(SOUND)).put(href, r);
  } catch { /* try again another time */ } finally { filling.delete(href); }
}

async function part(res, range) {
  const blob = await res.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range || '');
  const size = blob.size;
  let start = m && m[1] !== '' ? Number(m[1]) : 0;
  let end = m && m[2] !== '' ? Number(m[2]) : size - 1;
  if (m && m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  end = Math.min(end, size - 1);
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

// The app's Settings talk to this through messages: status, save all the music, forget the music.
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  const port = event.ports && event.ports[0];
  const say = (d) => { try { (port || event.source).postMessage(d); } catch { /* the page went away */ } };
  if (msg.type === 'xifo-status') event.waitUntil(status().then((s) => say({ type: 'xifo-status', ...s })));
  else if (msg.type === 'xifo-save-media') event.waitUntil(saveMedia(say));
  else if (msg.type === 'xifo-forget-media') event.waitUntil(caches.delete(SOUND).then(() => status()).then((s) => say({ type: 'xifo-status', ...s })));
});

async function status() {
  const core = await caches.open(SHELL);
  const coreHave = (await Promise.all(CORE.map((p) => core.match(url(p))))).filter(Boolean).length;
  const pics = new Set((await (await caches.open(PICS)).keys()).map((r) => r.url));
  const snd = new Set((await (await caches.open(SOUND)).keys()).map((r) => r.url));
  let bytesHave = 0, bytesAll = 0, mediaHave = 0;
  for (const [p, b] of MEDIA) { bytesAll += b; if (snd.has(url(p))) { mediaHave++; bytesHave += b; } }
  return {
    version: VERSION, ready: coreHave === CORE.length,
    images: IMAGES.filter((p) => pics.has(url(p))).length, imagesAll: IMAGES.length,
    media: mediaHave, mediaAll: MEDIA.length, bytesHave, bytesAll, saving: savingMedia,
  };
}

let savingMedia = false;
async function saveMedia(say) {
  if (savingMedia) return;
  savingMedia = true;
  try {
    await warmImages();
    const cache = await caches.open(SOUND);
    const have = new Set((await cache.keys()).map((r) => r.url));
    let done = 0, failed = 0;
    for (const [p] of MEDIA) {
      const u = url(p);
      if (!have.has(u)) {
        try {
          const r = await fetch(u, { cache: 'no-cache' });
          if (r.ok && r.status === 200) await cache.put(u, r); else failed++;
        } catch { failed++; }
      }
      done++;
      if (done % 3 === 0 || done === MEDIA.length) say({ type: 'xifo-progress', done, of: MEDIA.length, failed });
    }
  } finally {
    savingMedia = false;
    say({ type: 'xifo-status', ...(await status()) });
  }
}
