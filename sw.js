// Aura's offline helper (service worker).
// It only caches the app's own files and fonts so Aura opens without internet.
// It never sees or stores journal data: that lives in the browser's own storage on the phone.
const CACHE = "aura-v3";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/aura.css",
  "./js/actions.js",
  "./js/backup.js",
  "./js/body.js",
  "./js/calm.js",
  "./js/checkin.js",
  "./js/community.js",
  "./js/config.js",
  "./js/content.js",
  "./js/core.js",
  "./js/export.js",
  "./js/feedback.js",
  "./js/install.js",
  "./js/journal.js",
  "./js/opening.js",
  "./js/learn.js",
  "./js/main.js",
  "./js/pauseplan.js",
  "./js/reflection.js",
  "./js/story.js",
  "./js/strings.js",
  "./js/support.js",
  "./js/sync.js",
  "./js/today.js",
  "./js/ui.js",
  "./js/voice.js",
  "./js/wall.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon.png",
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return; // feedback form posts go straight to the network
  const url = new URL(req.url);
  const fonts = url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";
  if (url.origin !== location.origin && !fonts) return; // e.g. the reflection Worker: never cached

  // The app's own files (page, scripts, styles): network first, so an update never mixes old and
  // new files; the saved copy is used only when there's no internet.
  if (url.origin === location.origin && !url.pathname.startsWith("/icons/")) {
    const key = req.mode === "navigate" ? "./index.html" : req;
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(key, copy));
          }
          return res;
        })
        .catch(() => caches.match(key)),
    );
    return;
  }

  // Icons and fonts: use the saved copy, and refresh it in the background.
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res.ok || res.type === "opaque") {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
