const prefix = "kitlumo-" + self.registration.scope + "-",
  key = prefix + "BUILD_ID";
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== key) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    !req.url.startsWith(self.registration.scope) ||
    new URL(req.url).search ||
    req.headers.has("range")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(key);
      const stored = await cache.match(req);
      if (stored && req.mode !== "navigate") return stored;
      try {
        const res = await fetch(req);
        if (res.ok && res.status === 200 && !res.redirected)
          await cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (e) {
        if (stored) return stored;
        throw e;
      }
    })(),
  );
});
