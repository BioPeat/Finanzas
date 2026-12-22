const CACHE = 'finanzas-v12-31', SHARE_CACHE = 'compartido-finanzas';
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
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(new Request(u, { cache: 'reload' })))))); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('finanzas-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

// Archivos compartidos desde otra app: se guardan un momento en local y la app los abre en el importador
async function receiveShare(req) {
  try {
    const files = (await req.formData()).getAll('files').filter(f => f && f.size);
    await caches.delete(SHARE_CACHE);
    const c = await caches.open(SHARE_CACHE);
    for (let i = 0; i < files.length; i++) {
      await c.put('compartido-' + i, new Response(files[i], { headers: { 'content-type': files[i].type || 'application/octet-stream', 'x-name': encodeURIComponent(files[i].name || 'archivo') } }));
    }
  } catch (err) { }
  return Response.redirect('./#compartido', 303);
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) { e.respondWith(receiveShare(e.request)); return; }
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    const isIndex = /\/(index\.html)?$/.test(url.pathname);
    e.respondWith((async () => {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 1800);
      try {
        const r = await fetch(e.request, { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(t);
        // La copia se clona antes de entregar la respuesta: después ya está consumida
        if (r && r.ok && isIndex) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('index.html', copy)).catch(() => { })); }
        return r;
      } catch {
        clearTimeout(t);
        return (!isIndex && await caches.match(e.request)) || (await caches.match('index.html')) || fetch(e.request);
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

// Avisos con la app cerrada
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (err) { }
  e.waitUntil(self.registration.showNotification(d.title || 'Finanzas', { body: d.body || '', tag: d.tag || 'finanzas', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'es', data: { view: /^[a-z]+$/.test(d.view || '') ? d.view : 'resumen' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./#' + (e.notification.data?.view || 'resumen'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ws => {
    const w = ws[0]; if (!w) return self.clients.openWindow(url);
    await w.focus(); return w.navigate(url).catch(() => { });
  }));
});
