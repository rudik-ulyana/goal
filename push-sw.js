/* Service Worker Tracker: push-уведомления + офлайн-кэш только для quick.html. */
const QC = 'tracker-quick-v3';
const QURL = new URL('quick.html', self.registration.scope).href;
const quickAssets = ['assets/glass/tracker.js?v=3', 'assets/glass/tracker.css?v=3']
  .map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(QC).then(c => c.addAll([QURL, ...quickAssets].map(url => new Request(url, { cache: 'reload' })))).catch(() => {})
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.indexOf('tracker-quick') === 0 && k !== QC).map(k => caches.delete(k))))
    .catch(() => {})
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (quickAssets.includes(u.href)) {
    e.respondWith((async () => {
      const cache = await caches.open(QC);
      try {
        const response = await fetch(r);
        if (response.ok && !response.redirected) await cache.put(r, response.clone()).catch(() => {});
        return response;
      } catch {
        return (await cache.match(r)) || Response.error();
      }
    })());
    return;
  }
  if (!/\/quick\.html$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(QC);
    const hit = await c.match(QURL, { ignoreSearch: true });
    const upd = fetch(QURL, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && !res.redirected) c.put(QURL, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(upd.catch(() => {})); return hit; }
    try { return await upd; } catch (_) { return Response.error(); }
  })());
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  /* iOS требует показывать уведомление на каждый push, иначе подписку отзовут */
  e.waitUntil(self.registration.showNotification(d.title || 'Tracker', {
    body: d.body || '',
    tag: d.tag || undefined,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
