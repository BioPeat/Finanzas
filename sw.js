const CACHE = 'finanzas-v12-29';
const CORE = [
  './',
  'index.html',
  'css/app.css',
  'js/state.js',
  'js/finance.js',
  'js/charts.js',
  'js/importers.js',
  'js/live.js',
  'js/connectors.js',
  'js/strategy.js',
  'js/ai.js',
  'js/views-desktop.js',
  'js/views-mobile.js',
  'js/app.js',
  'actualizar.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u))))); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('finanzas-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 1800);
      try {
        const r = await fetch(e.request, { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(t);
        if (r && r.ok) caches.open(CACHE).then(c => c.put('index.html', r.clone())).catch(() => {});
        return r;
      } catch {
        clearTimeout(t);
        return (await caches.match('index.html')) || fetch(e.request);
      }
    })());
    return;
  }
  // Stale-while-revalidate para activos locales: 0 ms de bloqueo en arranque móvil
  e.respondWith(caches.open(CACHE).then(async c => {
    const cached = await c.match(e.request);
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return cached || (await net) || new Response('', { status: 504 });
  }));
});
