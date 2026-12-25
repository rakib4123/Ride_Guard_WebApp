/**
 * Opens RideGuard without a signal. Pages come from the network whenever it
 * answers, and from the last copy when it does not; build files never change,
 * so their copy is used first. Scores, maps, weather and anything else live is
 * never kept: an old reading must not pass for a current one.
 *
 * Registered as /sw.js?v=<build>, so every deploy gets its own cache.
 */
const CACHE = `rideguard-${new URL(self.location.href).searchParams.get('v')}`;
const PAGES = ['/now', '/route', '/map', '/history', '/profile', '/about'];
const isAsset = (url) => url.origin === self.location.origin && url.pathname.startsWith('/_next/static/');

async function keepAssets(urls) {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(urls.map(async (u) => {
    const url = new URL(u, self.location.origin);
    if (isAsset(url) && !(await cache.match(url.href))) await cache.add(url.href);
  }));
}

async function keepPage(path) {
  const res = await fetch(path, { cache: 'reload' });
  if (!res.ok || res.redirected) return;
  const html = await res.clone().text();
  await (await caches.open(CACHE)).put(path, res);
  await keepAssets(html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? []);
}

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.allSettled(PAGES.map(keepPage)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('rideguard-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// The page lists the build files it loaded, including ones only known at run time (the map).
self.addEventListener('message', (e) => {
  if (Array.isArray(e.data?.assets)) e.waitUntil(keepAssets(e.data.assets));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (isAsset(url)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const kept = await cache.match(url.href);
      if (kept) return kept;
      const res = await fetch(request);
      if (res.ok) e.waitUntil(cache.put(url.href, res.clone()));
      return res;
    })());
  } else if (request.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(url.pathname)) ?? (await cache.match('/now')) ?? Response.error();
    }));
  }
});
