// Service Worker: macht den Preisfinder offline nutzbar.
// Bei jeder Änderung an App-Dateien VERSION erhöhen, damit Geräte die neue Fassung laden.
const VERSION = 'v132';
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
  'js/ordner-admin.js',
  'js/suche.js',
  'js/einfuehrung.js',
  'js/installieren.js',
  'js/saison.js',
  'js/passend.js',
  'js/preisliste-pruefung.js',
  'data/filialen.json',
  'data/filialen/hildesheim.json',
  'data/preisliste.json',
  'fonts/fira-sans-latin-300-normal.woff2',
  'fonts/fira-sans-latin-400-normal.woff2',
  'fonts/fira-sans-latin-600-normal.woff2',
  'icons/logo.png',
  'icons/logo-hell.png',
  'icons/app-icon.svg',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'icons/rock.svg',
  'icons/ordner/ober-jacken.svg',
  'icons/ordner/ober-oberteile.svg',
  'icons/ordner/ober-strick.svg',
  'icons/ordner/ober-hosen.svg',
  'icons/ordner/ober-kleider.svg',
  'icons/ordner/ober-anzuege.svg',
  'icons/ordner/ober-leder.svg',
  'icons/ordner/ober-sport.svg',
  'icons/ordner/ober-waesche.svg',
  'icons/ordner/ober-bademode.svg',
  'icons/ordner/ober-vintage.svg',
  'icons/ordner/ober-textil.svg',
  'icons/ordner/ober-accessoires.svg',
  'icons/ordner/ober-struempfe.svg',
  'icons/ordner/anzug-hosenanzug-2-teile.svg',
  'icons/ordner/anzug-hosenanzug-3-teile.svg',
  'icons/ordner/damenkostum-jackenkleid-2-teile.svg',
  'icons/ordner/badeanzug-tankini.svg',
  'icons/ordner/badehose.svg',
  'icons/ordner/bademantel-lang.svg',
  'icons/ordner/bademantel-kurz.svg',
  'icons/ordner/bh-einfach.svg',
  'icons/ordner/bh-spitze.svg',
  'icons/ordner/bikini.svg',
  'icons/ordner/bikinihose-oberteil-einzeln.svg',
  'icons/ordner/blazer-jackett.svg',
  'icons/ordner/blazer-jersey-strick.svg',
  'icons/ordner/bluse-kurzarm.svg',
  'icons/ordner/bluse-langarm.svg',
  'icons/ordner/bluse-tunika-langform.svg',
  'icons/ordner/corsage.svg',
  'icons/ordner/dirndl-zweiteilig.svg',
  'icons/ordner/dirndl-dreiteilig.svg',
  'icons/ordner/gurtel-marke-leder.svg',
  'icons/ordner/gurtel-schmal.svg',
  'icons/ordner/gurtel-breit.svg',
  'icons/ordner/handschuhe-wolle-etc.svg',
  'icons/ordner/handschuhe-leder.svg',
  'icons/ordner/hemd-kurzarm.svg',
  'icons/ordner/hemd-langarm.svg',
  'icons/ordner/hose-shorts.svg',
  'icons/ordner/hose-bermuda.svg',
  'icons/ordner/hose-3-4.svg',
  'icons/ordner/hose-jeans-lang-und-7-8.svg',
  'icons/ordner/hose-ski.svg',
  'icons/ordner/hose-outdoor.svg',
  'icons/ordner/jacke-dunn-sommer.svg',
  'icons/ordner/jacke-fruhjahr-herbst-ubergang.svg',
  'icons/ordner/jacke-winter-dick.svg',
  'icons/ordner/jacke-fleece.svg',
  'icons/ordner/jacke-softshell-dunn.svg',
  'icons/ordner/jacke-softshell-mit-fleece.svg',
  'icons/ordner/jumpsuit-overall.svg',
  'icons/ordner/jeansjacke.svg',
  'icons/ordner/regenjacke-dunn.svg',
  'icons/ordner/jacke-outdoor-funktion.svg',
  'icons/ordner/kleid-schlicht-einfach.svg',
  'icons/ordner/kleid-ungefuttert.svg',
  'icons/ordner/kleid-gefuttert.svg',
  'icons/ordner/kleid-festlich.svg',
  'icons/ordner/kleid-strick-jersey.svg',
  'icons/ordner/kniestrumpfe-paar.svg',
  'icons/ordner/krawatte.svg',
  'icons/ordner/kostum-zweiteilig.svg',
  'icons/ordner/leggins-unterzieh.svg',
  'icons/ordner/leggins-sport.svg',
  'icons/ordner/lederhose-echt.svg',
  'icons/ordner/lederhose-kunst.svg',
  'icons/ordner/lederjacke-echt.svg',
  'icons/ordner/lederjacke-kunst.svg',
  'icons/ordner/ledermantel-jacke-lang-echt.svg',
  'icons/ordner/ledermantel-jacke-kunst.svg',
  'icons/ordner/lederrock.svg',
  'icons/ordner/mantel-dunn-fruhjahr-sommer.svg',
  'icons/ordner/mantel-dick-winter-ubergang.svg',
  'icons/ordner/mutze-woll-u-a.svg',
  'icons/ordner/nachthemd-kurz.svg',
  'icons/ordner/nachthemd-lang.svg',
  'icons/ordner/neglige.svg',
  'icons/ordner/rock-kurz.svg',
  'icons/ordner/rock-mittel-oder-lang.svg',
  'icons/ordner/schlafanzug-kurz.svg',
  'icons/ordner/schlafanzug-lang.svg',
  'icons/ordner/socken-strumpfe-paar.svg',
  'icons/ordner/sporthose-kurz.svg',
  'icons/ordner/sporthose-3-4-oder-7-8.svg',
  'icons/ordner/sporthose-lang.svg',
  'icons/ordner/sportjacke-trainingsjacke.svg',
  'icons/ordner/sportshirt-baumwolle.svg',
  'icons/ordner/sportshirt-funktion.svg',
  'icons/ordner/strickjacke-pullover-dunn.svg',
  'icons/ordner/strickjacke-pullover-dick.svg',
  'icons/ordner/strickweste-pullunder.svg',
  'icons/ordner/strick-langform.svg',
  'icons/ordner/strumpfhose-dunn-neuwertig.svg',
  'icons/ordner/strumpfhose-dick-neuwertig.svg',
  'icons/ordner/sweatshirt-jacke.svg',
  'icons/ordner/sweatshirt-jacke-m-kapuze.svg',
  'icons/ordner/top-basic.svg',
  'icons/ordner/top-bunt-print-pailletten.svg',
  'icons/ordner/t-shirt-basic.svg',
  'icons/ordner/t-shirt-bunt-print-pailletten.svg',
  'icons/ordner/t-shirt-langarm-polohemd.svg',
  'icons/ordner/tuch-schal-dunn.svg',
  'icons/ordner/tuch-schal-dick.svg',
  'icons/ordner/tuch-schal-seide-cashmere.svg',
  'icons/ordner/unterhemd-einfach.svg',
  'icons/ordner/unterhemd-seide-spitze.svg',
  'icons/ordner/unterhose-slip.svg',
  'icons/ordner/umstandshose.svg',
  'icons/ordner/weste-dunn.svg',
  'icons/ordner/weste-dick-daune.svg',
  'icons/ordner/weste-leder.svg',
  'icons/ordner/bettwasche-eine-garnitur.svg',
  'icons/ordner/kissenbezuge.svg',
  'icons/ordner/tischdecken-je-nach-grosse.svg',
  'icons/ordner/tischsets-und-kleine-deckchen.svg',
  'icons/ordner/handtuch-normale-grosse.svg',
  'icons/ordner/handtuch-gross.svg',
  'icons/ordner/vintage-top.svg',
  'icons/ordner/vintage-t-shirt-polo.svg',
  'icons/ordner/vintage-bluse-kurz.svg',
  'icons/ordner/vintage-bluse-lang.svg',
  'icons/ordner/vintage-pullover-dunn.svg',
  'icons/ordner/vintage-pullover-dick.svg',
  'icons/ordner/vintage-trainingsjacke.svg',
  'icons/ordner/vintage-jeansjacke.svg',
  'icons/ordner/vintage-blazer.svg',
  'icons/ordner/vintage-mantel-dunn.svg',
  'icons/ordner/vintage-mantel-dick.svg',
  'icons/ordner/vintage-jacke-dunn.svg',
  'icons/ordner/vintage-jacke-dick.svg',
  'icons/ordner/vintage-rock.svg',
  'icons/ordner/vintage-hose-stoff.svg',
  'icons/ordner/vintage-hose-jeans.svg',
  'icons/ordner/vintage-kleid.svg',
  'icons/ordner/vintage-abendkleid.svg',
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

// Dateien der ausgeblendeten neuen Methode sind kein Muss: Fehlen sie auf dem Server, wird die App trotzdem installiert.
const NUR_NEUE_METHODE = (pfad) => pfad.startsWith('data/filialen') || pfad.startsWith('icons/arten/') || pfad.startsWith('icons/schuhe/')
  || pfad === 'icons/rock.svg' || pfad === 'icons/mantel.svg';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all([
      c.addAll(DATEIEN.filter((f) => !NUR_NEUE_METHODE(f))),
      ...DATEIEN.filter(NUR_NEUE_METHODE).map((f) => c.add(f).catch(() => {})),
    ]))
    .then(() => self.skipWaiting()));
});

// Eine JSON-Datei nur in den Offline-Speicher legen, wenn sie sich lesen lässt.
// So überschreibt eine kaputte Preisliste nie die letzte funktionierende Fassung.
async function lesbar(req, res) {
  if (!new URL(req.url).pathname.endsWith('.json')) return true;
  try { await res.clone().json(); return true; } catch { return false; }
}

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
  if (new URL(req.url).pathname.endsWith('.php')) return; // Speichern auf dem Webspace: nie aus dem Cache
  const istDaten = new URL(req.url).pathname.includes('/data/');

  if (istDaten) {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok && await lesbar(req, res)) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); }
          return res;
        })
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
