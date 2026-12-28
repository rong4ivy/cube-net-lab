// Lets the site open without a connection. Online, the newest version always wins;
// the saved copy is used when there is no network or it takes longer than 4 seconds.
const STORE = 'cube-net-lab';
const FILES = ['./', 'app/zh.webmanifest', 'app/en.webmanifest', 'app/de.webmanifest', 'app/icon-180.png', 'app/icon-192.png', 'app/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(STORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), home = new URL('./', self.registration.scope);
  if (e.request.method !== 'GET' || !url.href.startsWith(home.href)) return;
  const page = e.request.mode === 'navigate', key = page ? home.href : url.origin + url.pathname;
  if (page && url.pathname !== home.pathname && url.pathname !== home.pathname + 'index.html') return;
  e.respondWith((async () => {
    const store = await caches.open(STORE), saved = await store.match(key);
    const fresh = fetch(page ? home.href : url.href, { cache: 'no-cache' }).then(async r => { if (r.ok) await store.put(key, r.clone()); return r; });
    e.waitUntil(fresh.catch(() => {}));
    if (!saved) return fresh;
    const late = new Promise(done => setTimeout(done, 4000, saved));
    return Promise.race([fresh.then(r => r.ok ? r : saved, () => saved), late]).then(r => r.clone());
  })());
});
