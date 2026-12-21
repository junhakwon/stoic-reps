// Offline support. Online, every app file comes from the network (so updates show up right away) and the copy is
// kept for offline use; offline, the kept copy is used. Bump VERSION when any file changes so phones pick it up.
const VERSION = "stoicreps-78";
const MP_CACHE = "unbothered-mediapipe-0.10.21";   // not tied to VERSION
const FILES = ["./", "index.html", "style.css", "app.js", "orders.js", "cam.js", "ghost.js", "core/reps.js", "quotes.js", "garmin.js", "wods.js", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "apple-touch-icon.png", "spidey.png", "widget/unbothered-widget.js", "looks.css", "core/model.js", "core/core.js", "core/dive.js", "core/sky.js", "core/moves.js", "core/sports.js", "core/gear.js", "vendor/three-core.min.js",
  "img/city.svg", "fonts/bebas-neue.woff2", "fonts/barlow-condensed-600.woff2", "fonts/cinzel-600.woff2", "fonts/cormorant-600.woff2", "fonts/cormorant-500-italic.woff2"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f =>
    fetch(f, { cache: "reload" }).then(r => r.ok && c.put(f, r)).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MP_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // the camera counter's model and runtime (15 MB): downloaded once, kept across app updates
  if (url.pathname.includes("/vendor/mediapipe/")) {
    e.respondWith(caches.open(MP_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match("index.html"))));
});
