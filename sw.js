/* Keeps a copy of the app on the device. Online: newest version first. Offline: the saved copy. */
const V = 'common-ground-v3', LIB = 'common-ground-lib';
const FILES = ['./', 'app.css', 'avatar.css', 'cards.js', 'quiz.js', 'extra.js', 'industry.js', 'depth.js', 'names.js', 'funds.js', 'places.js', 'more.js', 'avatar.js', 'lookup.js', 'sources.js', 'lines.js', 'mind.js', 'coach.js', 'app.js', 'grow.js', 'install.js', 'icon.svg', 'manifest.webmanifest', 'data/daily.json'];
const CDN = 'https://cdn.jsdelivr.net/', FL = CDN + 'gh/microsoft/fluentui-emoji@1ffb34c752ecf5d402f04cfb4b392c77f57c54bc/assets/';
const EXTRA = [CDN + 'npm/@fontsource-variable/figtree@5.3.1/files/figtree-latin-wght-normal.woff2', FL + 'Woman%20office%20worker/Medium/3D/woman_office_worker_3d_medium.png', FL + 'Man%20office%20worker/Medium/3D/man_office_worker_3d_medium.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  try { await c.add('data/library.json'); } catch { }
  const l = await caches.open(LIB); for (const u of EXTRA) try { await l.add(u); } catch { }
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('common-ground') && k !== V && k !== LIB) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) return e.respondWith((async () => {
    const c = await caches.open(V), key = e.request.mode === 'navigate' ? './' : e.request;
    try {
      const r = await Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(no, 4000))]);
      if (r.ok) c.put(key, r.clone()); return r;
    } catch { return await c.match(key, { ignoreSearch: true }) || fetch(e.request); }
  })());
  if (u.hostname === 'cdn.jsdelivr.net') e.respondWith((async () => {
    const c = await caches.open(LIB), hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r;
  })());
});
