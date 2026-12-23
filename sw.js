// Offline-first. The app's files are kept in a cache named after VERSION and served from it straight away, so the app
// opens at once whatever the network is doing. Bump VERSION when any file changes: the phone fetches this file afresh
// whenever the app opens or comes back, sees the new VERSION, downloads the new set in the background, and the page
// reloads into it when you're not in the middle of something (app.js).
const VERSION = "stoicreps-88";
const MP_CACHE = "unbothered-mediapipe-0.10.21";   // not tied to VERSION
const FILES = ["./", "index.html", "style.css", "app.js", "orders.js", "cam.js", "ghost.js", "core/reps.js", "quotes.js", "garmin.js", "wods.js", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "apple-touch-icon.png", "spidey.png", "widget/unbothered-widget.js", "looks.css", "core/model.js", "core/core.js", "core/dive.js", "core/sky.js", "core/moves.js", "core/sports.js", "core/gear.js", "vendor/three-core.min.js",
  "img/city.svg", "fonts/bebas-neue.woff2", "fonts/barlow-condensed-600.woff2", "fonts/cinzel-600.woff2", "fonts/cormorant-600.woff2", "fonts/cormorant-500-italic.woff2"];
const FIG_CACHE = "unbothered-figure";             // the 3D figure's built particles (core/core.js keys it by its own fingerprint)
self.addEventListener("install", e => {
  // all or nothing: if any file fails to download, this version doesn't install and the one in use carries on
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f =>
    fetch(f, { cache: "reload" }).then(r => { if (!r.ok) throw new Error(f + " " + r.status); return c.put(f, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![VERSION, MP_CACHE, FIG_CACHE].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // the camera counter's model and runtime (15 MB): downloaded once, kept across app updates
  if (url.pathname.includes("/vendor/mediapipe/")) {
    e.respondWith(caches.open(MP_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // the app's own files: from the cache (an opened app is a navigation to the start page); anything else from the
  // network, kept for offline use, falling back to the cache
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === "navigate" ? "index.html" : e.request, { ignoreSearch: true }).then(hit => hit ||
    fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || caches.match("index.html"))))));
});
