// De volle site gebruikt geen lichte starter. Wie die hier eerder wel had, raakt hem hiermee kwijt; anders vraagt niemand dit bestand op.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('starter-')) await caches.delete(k);
      await registration.unregister();
      for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url);
    })()
  )
);
