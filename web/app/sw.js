// Keeps the whole game on the phone, so it opens without a connection. tools/site.py fills in the version and the files.
// A new version is fetched in the background and used the next time the game opens.
const VERSION = "orb-weaver-__VERSION__", FILES = __FILES__;
addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith("orb-weaver-") && k !== VERSION).map(k => caches.delete(k))))));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
