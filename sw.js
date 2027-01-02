const CACHE = 'finanzas-v12-45', SHARE_CACHE = 'compartido-finanzas';
// index.html pide sus archivos con ?v=revisión: así nunca se mezclan piezas de dos versiones (lo mantiene tools/sincronizar_version.py)
const V = '?v=' + CACHE.split('-').pop();
// Imprescindibles: si falta alguno, la versión nueva no se instala y la anterior sigue funcionando sin conexión
const CORE = [
  './',
  'index.html',
  ...['css/app.css', 'js/state.js', 'js/finance.js', 'js/charts.js', 'js/importers.js', 'js/live.js', 'js/connectors.js', 'js/strategy.js', 'js/ai.js', 'js/views-desktop.js', 'js/views-mobile.js', 'js/app.js'].map(f => f + V)
];
const EXTRA = [
  'actualizar.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => { const add = u => c.add(new Request(u, { cache: 'reload' })); return Promise.all([...CORE.map(add), Promise.allSettled(EXTRA.map(add))]); })); });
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
      const cached = await caches.match(isIndex ? 'index.html' : e.request);
      const net = fetch(e.request, { cache: 'no-store' }).then(async r => {
        if (!isIndex || !r.ok) return r;
        // Si en el servidor ya hay otra versión, esta apertura usa la copia completa y la nueva entra en la siguiente (cuando esté descargada entera)
        const copy = r.clone(), same = (await r.clone().text()).includes('app.css' + V);
        if (same) await caches.open(CACHE).then(c => c.put('index.html', copy)).catch(() => { });
        return same || !cached ? r : cached;
      });
      e.waitUntil(net.catch(() => { }));
      if (!cached) return net.catch(async err => (await caches.match('index.html')) || Promise.reject(err));
      // Primero la red, pero sin hacer esperar: con copia guardada se le dan 120 ms y la respuesta tardía renueva la copia
      const r = await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, 120))]);
      return r || cached.clone();
    })());
    return;
  }
  // Stale-while-revalidate para activos locales: 0 ms de bloqueo en arranque móvil
  e.respondWith(caches.open(CACHE).then(async c => {
    const cached = await c.match(e.request);
    if (cached && url.search === V) return cached; // archivo de esta versión: no cambia
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || new Response('', { status: 504 });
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
