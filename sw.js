// Keeps the whole game on the phone, so it opens without a connection. tools/site.py fills in the version and the files.
// A new version is fetched in the background and used the next time the game opens.
const VERSION = "orb-weaver-de74d4604e8c", FILES = ["./", "app.js", "audio/birds/alarm.wav", "audio/birds/song0.wav", "audio/birds/song1.wav", "audio/birds/song2.wav", "audio/birds/song3.wav", "audio/wings/beetle.wav", "audio/wings/butterfly.wav", "audio/wings/dauber.wav", "audio/wings/gnat.wav", "audio/wings/moth.wav", "audio/wings/wasp.wav", "core.js", "duel.html", "endings.js", "icon-180.png", "icon-192.png", "icon-512.png", "life.js", "manifest.webmanifest", "music.js", "scene.js", "sound.js", "spring.js", "stand.js", "steady.js", "web.wasm", "wild.js"];
addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith("orb-weaver-") && k !== VERSION).map(k => caches.delete(k))))));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
