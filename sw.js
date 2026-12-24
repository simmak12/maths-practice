// Offline support. Saved files are used straight away, and fresh copies are
// fetched in the background, so an update shows the next time the app opens.
// Add any new app file to FILES, or it will be missing offline.
const PREFIX = 'eleven-plus-maths-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'index.html', 'style.css', 'questions.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const URLS = FILES.map(f => new URL(f, self.registration.scope).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(URLS.map(u => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !URLS.includes(url)) return;
  const saved = caches.open(CACHE).then(c => c.match(url));
  const fresh = fetch(url, { cache: 'no-cache' }).then(async r => {
    if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(url, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(saved.then(r => r || fresh));
});
