// Service Worker: macht den Preisfinder offline nutzbar.
// Bei jeder Änderung an App-Dateien VERSION erhöhen, damit Geräte die neue Fassung laden.
const VERSION = 'v28';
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
  'js/freude.js',
  'js/ordner.js',
  'js/ordner-ansicht.js',
  'data/filialen.json',
  'data/filialen/hildesheim.json',
  'data/ordner/hildesheim.json',
  'fonts/fira-sans-latin-300-normal.woff2',
  'fonts/fira-sans-latin-400-normal.woff2',
  'fonts/fira-sans-latin-600-normal.woff2',
  'icons/logo.png',
  'icons/logo-hell.png',
  'icons/rock.svg',
  'icons/arten/abendkleid.svg',
  'icons/arten/anzug.svg',
  'icons/arten/blazer.svg',
  'icons/arten/daunenjacke.svg',
  'icons/arten/daunenmantel.svg',
  'icons/arten/etui.svg',
  'icons/arten/etuikleid.svg',
  'icons/arten/fleecejacke.svg',
  'icons/arten/geldboerse.svg',
  'icons/arten/guertel.svg',
  'icons/arten/guerteltasche.svg',
  'icons/arten/hemd.svg',
  'icons/arten/hoodie.svg',
  'icons/arten/jeansjacke.svg',
  'icons/arten/jumpsuit.svg',
  'icons/arten/krawatte.svg',
  'icons/arten/langarmshirt.svg',
  'icons/arten/laufjacke.svg',
  'icons/arten/lederjacke.svg',
  'icons/arten/leggings.svg',
  'icons/arten/maxirock.svg',
  'icons/arten/minirock.svg',
  'icons/arten/muetze.svg',
  'icons/arten/parka.svg',
  'icons/arten/poloshirt.svg',
  'icons/arten/pullover.svg',
  'icons/arten/regenjacke.svg',
  'icons/arten/rollkragen.svg',
  'icons/arten/sakko.svg',
  'icons/arten/shopper.svg',
  'icons/arten/sport-bh.svg',
  'icons/arten/sporthose.svg',
  'icons/arten/sportshirt.svg',
  'icons/arten/sporttasche.svg',
  'icons/arten/steppjacke.svg',
  'icons/arten/stoffhose.svg',
  'icons/arten/strickjacke.svg',
  'icons/arten/strickkleid.svg',
  'icons/arten/sweatjacke.svg',
  'icons/arten/sweatshirt.svg',
  'icons/arten/tights.svg',
  'icons/arten/top.svg',
  'icons/arten/trainingsanzug.svg',
  'icons/arten/trainingsjacke.svg',
  'icons/arten/trenchcoat.svg',
  'icons/arten/trikot.svg',
  'icons/arten/tunika.svg',
  'icons/arten/uebergangsjacke.svg',
  'icons/arten/umhaengetasche.svg',
  'icons/arten/winterjacke.svg',
  'icons/mantel.svg',
  'icons/schuhe/bootsschuhe.svg',
  'icons/schuhe/espadrilles.svg',
  'icons/schuhe/fussballschuhe.svg',
  'icons/schuhe/gummistiefel.svg',
  'icons/schuhe/halbschuhe.svg',
  'icons/schuhe/hallenschuhe.svg',
  'icons/schuhe/hausschuhe.svg',
  'icons/schuhe/laufschuhe.svg',
  'icons/schuhe/loafer.svg',
  'icons/schuhe/pantoletten.svg',
  'icons/schuhe/stiefeletten.svg',
  'icons/schuhe/winterstiefel.svg',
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
