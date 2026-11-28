// Service Worker: macht den Preisfinder offline nutzbar.
// Bei jeder Änderung an App-Dateien VERSION erhöhen, damit Geräte die neue Fassung laden.
const VERSION = 'v13';
const CACHE = `preisfinder-${VERSION}`;
const DATEIEN = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/admin.js',
  'js/ansicht.js',
  'js/csv.js',
  'js/dom.js',
  'js/pricing.js',
  'js/store.js',
  'data/filialen.json',
  'data/filialen/hildesheim.json',
  'fonts/fira-sans-latin-300-normal.woff2',
  'fonts/fira-sans-latin-400-normal.woff2',
  'fonts/fira-sans-latin-600-normal.woff2',
  'icons/logo.png',
  'icons/logo-hell.png',
  'icons/rock.svg',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('preisfinder-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Preislisten: zuerst aus dem Netz (damit Änderungen ankommen), offline aus dem Cache.
// Alles andere: zuerst aus dem Cache, im Hintergrund aktualisieren.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const istDaten = new URL(req.url).pathname.includes('/data/');

  if (istDaten) {
    event.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); } return res; })
        .catch(() => caches.match(req)),
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const netz = fetch(req)
        .then((res) => { if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); } return res; })
        .catch(() => cached);
      return cached || netz;
    }),
  );
});
