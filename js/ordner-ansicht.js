// Reiter „Bewährte Methode“: Preisfindung wie im Ordner (feste Euro-Beträge).
// Eigener Zustand und eigene Daten (data/preisliste.json, eine Preisliste für alle Filialen), die neue Methode bleibt unberührt.
import { h, leere } from './dom.js';
import { anteilText, berechneOrdnerPreis, neuwarePreis, spanne } from './ordner.js';
import { einfach, erkenne, finde, haeufig, merkeNutzung, zuletzt } from './suche.js';
import { festhalten, melde as meldeNichtGefunden, verwerfen, vormerken } from './nicht-gefunden.js';
import { buchstabe } from './pricing.js';
import { haeufigAn, oberkategorienAn, vorlesenAn } from './ansicht.js';
import { istGueltigePreisliste, pruefePreisliste } from './preisliste-pruefung.js';

let daten = null;
let fehler = null;
let u = null; // Helfer aus app.js: kachel, lensKnopf, lensHilfe, haptik, sprich, feiereFund, render

// Carsten 29.11.2026: Kamera und Fragezeichen als eigene Symbole in Zweimalschön-Beere (statt bunter Emojis),
// passend zur Lupe. Farbe über currentColor aus .symbol-beere (CSS), damit hell und dunkel stimmen.
const SYMBOLE = {
  kamera: '<path d="M3.5 8.5a2 2 0 0 1 2-2h2.2l1.5-2.2h5.6l1.5 2.2h2.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
  liste: '<path d="M4 5h16M4 10h16M4 15h16M4 20h10"/>', // Carsten 30.11.2026, Variante D
  frage: '<circle cx="12" cy="12" r="9.2"/><path d="M9.3 9.4a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.3-2.7 4"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/>',
};
function beereSymbol(name) {
  const el = h('span', { class: 'symbol-beere' });
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOLE[name]}</svg>`;
  return el;
}

let s = neu();
function neu() {
  return { schritt: 'teil', teil: null, markeGesetzt: false, marke: null, lens: false, materialien: {}, materialGesetzt: false, neupreis: null, gefeiert: null };
}
let teilSuche = '';
let bereich = 'teile';
// Gewählte Oberkategorie in „Kategorie A–Z“: null = Übersicht, 'alle' = ganze Liste A–Z, sonst die id.
let ober = null;
// Einstellung „Oberkategorien“ (unter Einstellungen oben rechts): an = erst Warengruppe, dann Kleidungsstück; aus = lange Liste A–Z.
let mitOber = oberkategorienAn();
let markenSuche = '';

// Eine überregionale Preisliste für alle Filialen (Carsten 29.11.2026), deshalb ohne Filial-Namen in der Datei.
export const PREISLISTE = 'data/preisliste.json';
export const PREISLISTE_DATEI = 'preisliste.json';

// Die zuletzt geladene, geprüfte Preisliste bleibt auf dem Gerät. Ist die Datei auf dem Server einmal kaputt
// (z. B. ein Tippfehler beim Bearbeiten), rechnet die App damit weiter, statt in allen Filialen stehen zu bleiben.
const GUTE_LISTE = 'zms:preisliste-gut';
let version = null; // SHA-256 der geladenen Datei, wie speichern.php sie berechnet (für den Schutz vor Überschreiben)
let warnung = null; // { stand } wenn die Datei auf dem Server kaputt ist und die gespeicherte Liste gilt

class KaputteListe extends Error {}

function ladeGute() {
  try {
    const g = JSON.parse(localStorage.getItem(GUTE_LISTE) ?? 'null');
    return g && istGueltigePreisliste(g.daten) ? g : null;
  } catch { return null; }
}
function merkeGute(liste, v) {
  try { localStorage.setItem(GUTE_LISTE, JSON.stringify({ zeit: new Date().toISOString(), version: v, daten: liste })); } catch { /* Speicher voll oder gesperrt */ }
}

async function pruefsumme(bytes) {
  try {
    const h = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; } // ohne https gibt es crypto.subtle nicht
}

/**
 * Lädt data/preisliste.json. Eine kaputte oder unvollständige Datei wird nie übernommen:
 * Dann gilt die bisherige Liste weiter (im Speicher oder zuletzt auf dem Gerät gesichert) mit einem Hinweis.
 * Liefert true, wenn neu gezeichnet werden sollte.
 */
export async function ladeOrdner() {
  const warnungVorher = !!warnung;
  try {
    const res = await fetch(PREISLISTE, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status === 404 ? 'Die Preisliste (data/preisliste.json) fehlt auf dem Server.' : `Der Server antwortet mit Fehler ${res.status}.`);
    const bytes = await res.arrayBuffer();
    let neueDaten;
    try { neueDaten = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new KaputteListe('Die Datei data/preisliste.json ist beschädigt und lässt sich nicht lesen.'); }
    const probleme = pruefePreisliste(neueDaten, 1);
    if (probleme.length) throw new KaputteListe(`Die Datei data/preisliste.json ist unvollständig: ${probleme[0]}`);
    const geaendert = JSON.stringify(neueDaten) !== JSON.stringify(daten);
    const v = await pruefsumme(bytes);
    if (geaendert || v !== version || !ladeGute()) merkeGute(neueDaten, v);
    daten = neueDaten;
    version = v;
    fehler = null;
    warnung = null;
    return geaendert || warnungVorher;
  } catch (e) {
    const kaputt = e instanceof KaputteListe;
    if (!daten) {
      const gut = ladeGute();
      if (gut) { daten = gut.daten; version = gut.version ?? null; }
    }
    if (daten) {
      if (kaputt) {
        // Die Datei auf dem Server ist kaputt: Die Fassung des Servers kennt die App dann nicht.
        if (!warnung) warnung = { stand: ladeGute()?.zeit ?? null, grund: e.message };
        version = null;
      }
      fehler = null;
      return !!warnung !== warnungVorher;
    }
    fehler = kaputt
      ? `${e.message} Auf diesem Gerät gibt es noch keine ältere Preisliste. Bitte der Administration Bescheid geben.`
      : `${e.message ?? e} Bitte prüfen, ob das Gerät mit dem Internet verbunden ist, und die App noch einmal öffnen.`;
    return false;
  }
}

/** Prüfsumme der geladenen Datei (null, wenn unbekannt oder die Datei auf dem Server kaputt ist). */
export const ordnerVersion = () => version;
export const ordnerWarnung = () => warnung;

function warnHinweis() {
  if (!warnung) return null;
  const zeit = warnung.stand ? new Date(warnung.stand) : null;
  const wann = zeit && !Number.isNaN(zeit.getTime())
    ? ` vom ${zeit.toLocaleDateString('de-DE')}, ${zeit.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : '';
  return h('div', { class: 'hinweisband preisliste-warnung', role: 'alert' },
    h('p', {}, h('strong', {}, 'Die Preisliste auf dem Server ist beschädigt. '),
      `Die App rechnet weiter mit der zuletzt geladenen Preisliste${wann}. Bitte der Administration Bescheid geben.`));
}

export const ordnerMittenDrin = () => s.schritt !== 'teil' || !!s.teil;

// ---------- Zurückblättern ----------
// Jeder Wechsel (Schritt, Oberkategorie, Liste) wird ein Eintrag im Browser-Verlauf.
// So führt „Zurück“ (Wischen vom linken Rand in Safari, Zurück-Taste bei Android oder am Computer)
// eine Seite zurück statt aus der App heraus.
let tiefe = 0;
const zustand = () => ({ s: structuredClone(s), ober, bereich, tiefe });
function merke() {
  tiefe += 1;
  try { history.pushState({ ordner: zustand() }, ''); } catch { /* ohne Verlauf geht es auch */ }
}
window.addEventListener('popstate', (e) => {
  const z = e.state?.ordner;
  if (!z || !u || !daten || location.hash === '#admin') return;
  s = structuredClone(z.s); ober = z.ober; bereich = z.bereich; tiefe = z.tiefe;
  teilSuche = ''; markenSuche = '';
  document.querySelectorAll('dialog.blatt[open]').forEach((d) => d.close());
  zeige('zurueck', () => window.scrollTo({ top: 0 }));
});

// Als App auf dem Home-Bildschirm (und in der Vorschau) gibt es kein Wischen des Browsers:
// dort selbst erkennen, ob vom linken Rand nach rechts gewischt wird.
const eigenesWischen = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || window.self !== window.top;
let wisch = null;
const buehne = () => document.querySelector('.ordner .buehne');
const wischEnde = () => { const b = buehne(); if (b) { b.style.transform = ''; b.style.transition = ''; b.style.boxShadow = ''; } wisch = null; };
if (eigenesWischen) {
  document.addEventListener('touchstart', (e) => {
    const p = e.touches[0];
    if (e.touches.length !== 1 || p.clientX > 40 || !(tiefe > 0) || location.hash === '#admin') return;
    if (e.target.closest?.('input, textarea, select, dialog')) return;
    wisch = { x: p.clientX, y: p.clientY, dx: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!wisch) return;
    const p = e.touches[0];
    const dx = p.clientX - wisch.x; const dy = p.clientY - wisch.y;
    if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { wischEnde(); return; }
    wisch.dx = dx;
    const b = buehne();
    // Die Seite folgt dem Finger, wie in iOS-Apps.
    if (b && dx > 0 && !ruhig()) { b.style.transition = 'none'; b.style.transform = `translateX(${dx}px)`; b.style.boxShadow = '-8px 0 24px rgba(0,0,0,.12)'; }
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!wisch) return;
    const weit = wisch.dx > 80;
    const b = buehne();
    if (weit && b && !ruhig()) {
      // Ganz hinausschieben, dann zurückblättern (ohne zweite Animation).
      b.style.transition = 'transform .16s ease-out'; b.style.transform = 'translateX(100%)';
      wisch = null;
      setTimeout(() => { ohneUebergang = true; history.back(); }, 150);
      return;
    }
    if (b) { b.style.transition = 'transform .2s ease-out'; b.style.transform = ''; b.style.boxShadow = ''; setTimeout(wischEnde, 220); } else wischEnde();
    if (weit) history.back();
  });
  document.addEventListener('touchcancel', () => wischEnde());
}

// ---------- Übergänge ----------
// Neue Seiten gleiten herein (View Transitions). Bei „Weniger Bewegung“ ohne Animation.
const ruhig = () => document.documentElement.classList.contains('ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches;
let ohneUebergang = false;
function zeige(richtung = 'vor', danach) {
  const tun = () => { u.render(); danach?.(); };
  if (!document.startViewTransition || ruhig() || ohneUebergang) { ohneUebergang = false; tun(); return; }
  const root = document.documentElement;
  root.dataset.richtung = richtung;
  try {
    const vt = document.startViewTransition(tun);
    vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});
    vt.finished.catch(() => {}).finally(() => { delete root.dataset.richtung; });
  } catch { tun(); }
}

export function setzeOrdnerZurueck() {
  s = neu();
  teilSuche = '';
  markenSuche = '';
  ober = null;
}

// Nach „/“ darf die Zeile umbrechen, sonst ragen lange Namen wie „Damenkostüm/Jackenkleid“ aus dem Kasten.
// Umbruch nur zwischen ganzen Wörtern (Carsten 29.11.2026): nach „/“ darf umbrochen werden,
// Wörter mit Bindestrich („T-Shirt“, „-jacke“) bleiben zusammen.
const umbruch = (text) => text.replace(/\//g, '/\u200B').split(/([^\s\u200B]*-[^\s\u200B]*)/).filter(Boolean)
  .map((t) => (t.includes('-') ? h('span', { class: 'am-stueck' }, t) : t));
// „Kategorie A–Z“ zweizeilig, damit „A–Z“ nie auseinandergerissen wird.
export const bereichsName = (name) => {
  const m = name.match(/^(.*\S)\s+(A–Z)$/);
  return m ? [h('span', { class: 'segment-zeile' }, m[1]), h('span', { class: 'segment-zeile' }, m[2])] : name;
};
// Suchfeld mit X rechts: löscht die Eingabe mit einem Tipp. Das X erscheint erst, wenn etwas eingetippt ist.
function mitX(feld, beimLeeren) {
  const x = h('button', { type: 'button', class: 'feld-leeren', 'aria-label': 'Eingabe löschen', onclick: () => {
    feld.value = '';
    beimLeeren();
  } }, '✕');
  return h('div', { class: 'feld-mit-x such-mit-x' }, feld, x);
}
const euro = (z) => `${z.toFixed(2).replace('.', ',')} €`;
const markenBadge = (m) => (m.absprache ? 'A' : `+${spanne(m.aufschlag.von, m.aufschlag.bis, m.aufschlag.ab).replace(' €', '')} €`);

function schritte() {
  if (s.schritt === 'neuware' || s.schritt === 'lens') {
    return [{ id: s.schritt, titel: s.schritt === 'lens' ? 'Neupreis über Google Lens' : 'Neuware mit Etikett', kurz: s.schritt === 'lens' ? 'Google Lens' : 'Neuware', fertig: false }];
  }
  const matText = Object.entries(s.materialien).filter(([, a]) => a > 0)
    .map(([id, a]) => `${a} % ${daten.materialien.find((m) => m.id === id)?.name}`).join(', ');
  return [
    { id: 'teil', titel: 'Welches Kleidungsstück?', kurz: 'Kategorie', fertig: !!s.teil, wert: s.teil?.name },
    { id: 'marke', titel: 'Welche Marke?', kurz: 'Marke', fertig: s.markeGesetzt, wert: s.marke ? s.marke.name : 'ohne Marke' },
    { id: 'material', titel: 'Besonderes Material?', kurz: 'Material', fertig: s.materialGesetzt, wert: matText || 'keins' },
    { id: 'ergebnis', titel: 'Preis', kurz: 'Preis', fertig: false },
  ];
}

const REIHE = ['teil', 'marke', 'material', 'ergebnis'];
function gehe(id) {
  festhalten(); // eine Suche ohne Treffer zählt, sobald man weitergeht (Liste „Nicht gefunden“)
  const richtung = REIHE.indexOf(id) < REIHE.indexOf(s.schritt) ? 'zurueck' : 'vor';
  s.schritt = id;
  if (id === 'marke') { markenSuche = ''; }
  merke();
  zeige(richtung, () => window.scrollTo({ top: 0 }));
  // Vorlesen: die Frage des neuen Schritts (der Preis wird beim Anzeigen selbst vorgelesen).
  if (id !== 'ergebnis') { const f = schritte().find((x) => x.id === id); if (f) u.sprich(f.titel); }
}

function naechstesTeil() {
  setzeOrdnerZurueck();
  merke();
  zeige('vor', () => window.scrollTo({ top: 0 }));
  u.sprich('Nächstes Kleidungsstück');
}

export function renderOrdner(umgebung) {
  u = umgebung;
  if (fehler) return h('div', { class: 'fehler', role: 'alert' }, h('h2', {}, 'Die Preisliste konnte nicht geladen werden.'), h('p', {}, fehler));
  if (!daten) return h('p', { class: 'laden' }, 'Ordner-Preisliste wird geladen …');
  // Startpunkt im Verlauf festhalten, damit „Zurück“ bis hierher führt.
  if (!history.state?.ordner) { try { history.replaceState({ ordner: zustand() }, ''); } catch { /* egal */ } }
  const liste = schritte();
  const index = Math.max(0, liste.findIndex((x) => x.id === s.schritt));
  const schritt = liste[index];
  const inhalt = s.schritt === 'teil' ? renderTeil(schritt, index)
    : s.schritt === 'marke' ? renderMarke(schritt, index)
      : s.schritt === 'material' ? renderMaterial(schritt, index)
        : s.schritt === 'ergebnis' ? renderErgebnis(schritt, index)
          : renderNeuware(schritt, s.schritt === 'lens');
  // Der Preis rechnet ab dem Kleidungsstück immer mit: auf dem Handy unten als Leiste,
  // auf iPad und Computer rechts als Spalte. Auf der Preisseite selbst nicht doppelt.
  const mitPreis = !['ergebnis', 'neuware', 'lens'].includes(s.schritt);
  return [warnHinweis(), h('div', { class: `ablauf ordner${mitPreis ? ' mit-preisspalte' : ''}` },
    renderUebersicht(liste.filter((x) => x.id !== 'ergebnis'), index),
    h('section', { class: 'buehne', 'aria-live': 'polite' }, inhalt),
    mitPreis && h('aside', { class: 'preis-spalte', 'aria-label': 'Preis' }, preisSpalteInhalt())),
  daumenleiste(!['ergebnis', 'neuware', 'lens'].includes(s.schritt))];
}

// ---------- Preis immer sichtbar ----------
const aktuellerPreis = () => (s.teil ? berechneOrdnerPreis(daten, s) : null);
function preisleisteInhalt() {
  const r = aktuellerPreis();
  if (!r) return [];
  return [h('span', { class: 'preisleiste-text' },
    h('span', { class: 'preisleiste-was' }, s.teil.name),
    h('span', { class: 'preisleiste-marke' }, s.marke ? (s.marke.absprache ? `${s.marke.name} · A = Absprache` : s.marke.name) : s.markeGesetzt ? 'ohne Markenaufschlag' : 'Marke noch offen')),
  h('span', { class: 'preisleiste-preis' }, s.marke?.absprache && warnZeichen(), spanne(r.von, r.bis, r.ab)),
  h('span', { class: 'preisleiste-pfeil', 'aria-hidden': 'true' }, '›')];
}
function preisSpalteInhalt() {
  const r = aktuellerPreis();
  if (!r) {
    return h('div', { class: 'preis-spalte-leer' },
      h('span', { class: 'preis-spalte-symbol', 'aria-hidden': 'true' }, '€'),
      h('p', {}, 'Hier steht der Preis, sobald ein Kleidungsstück gewählt ist. Er rechnet bei jeder Wahl sofort mit.'));
  }
  return [preisKarte(r), rechenweg(r)];
}
// Nach jeder Änderung (z. B. am Material-Regler) Leiste und Spalte neu rechnen, ohne die Seite neu zu zeichnen.
function aktualisierePreis() {
  const leiste = document.querySelector('.preisleiste');
  if (leiste) { leere(leiste, preisleisteInhalt()); setzePreisleiste(leiste); }
  const spalte = document.querySelector('.preis-spalte');
  if (spalte) leere(spalte, preisSpalteInhalt());
  const blatt = document.querySelector('.rechenweg-blatt[open] .blatt-inhalt');
  if (blatt) leere(blatt, preisSpalteInhalt());
}

// Aus der Mappe: „Bei besonderen Teilen bitte den Preis nach fachkundiger Beurteilung gestalten.“
export const ABSPRACHE_HINWEIS = 'Besonderes Teil: Schau es dir bitte genau an und nimm dir etwas Zeit für die Preisrecherche und Absprache.';

// Carsten 29.11.2026: Warndreieck vor dem Preis bei „A“, damit klar ist: Das ist noch nicht der richtige Preis.
function warnZeichen() {
  const z = h('span', { class: 'warn-zeichen', role: 'img', 'aria-label': 'Achtung, Preis noch offen' });
  z.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 1.4 21h21.2z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9v5.6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.5" fill="#fff"/></svg>';
  return z;
}

function preisKarte(r, gross = false) {
  const preisText = spanne(r.von, r.bis, r.ab);
  // Carsten 29.11.2026: Bei „A“ (Absprache) ist die Preisfindung noch nicht fertig, deshalb gelb statt lila und ein Hinweis.
  const offen = Boolean(s.marke?.absprache);
  const karte = h('div', { class: `preis-karte${gross ? ' preis-karte-gross' : ' preis-karte-klein'}${offen ? ' preis-offen' : ''}`, role: 'status' },
    h('p', { class: 'preis-label' }, `${s.teil.name} · ${s.marke ? s.marke.name : s.markeGesetzt ? 'ohne Marke' : 'Marke offen'}`),
    h('p', { class: `preis${r.bis != null || r.ab ? ' preis-spanne' : ''}` }, offen && warnZeichen(), preisText),
    offen && h('p', { class: 'preis-offen-hinweis' }, h('strong', {}, ABSPRACHE_HINWEIS)));
  if (gross) gleichBreit(karte);
  return vorlesbar(karte, () => (offen ? `${ansage(preisText)} ${ABSPRACHE_HINWEIS}` : ansage(preisText)));
}

// Carsten 29.11.2026: Auf Tablet, iPad und Laptop (breite Preiskarte) ist der Preis groß und schließt links und rechts
// ungefähr mit der ersten Zeile (Kleidungsstück · Marke) ab. Die Grundgrößen kommen aus dem CSS (@container ab 560 px),
// hier werden Zeile und Preis nur noch aufeinander abgestimmt. Auf dem Handy (schmale Karte) bleibt alles wie im CSS.
function gleichBreit(karte) {
  if (!('ResizeObserver' in window)) return;
  const breite = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
  let zuletzt = 0;
  // Läuft bei jeder Größenänderung der Karte (Drehen, Schriftgröße), nicht bei jedem Neuzeichnen.
  new ResizeObserver(() => {
    const label = karte.querySelector('.preis-label'), preis = karte.querySelector('.preis');
    if (!label || !preis || !karte.isConnected) return;
    const kb = karte.getBoundingClientRect().width;
    if (Math.abs(kb - zuletzt) < 1) return;
    zuletzt = kb;
    label.style.fontSize = ''; preis.style.fontSize = '';
    if (getComputedStyle(label).getPropertyValue('--breit').trim() !== '1') return;
    const innen = karte.clientWidth ? kb * (karte.clientWidth - 2 * parseFloat(getComputedStyle(karte).paddingLeft)) / karte.clientWidth : kb;
    const lf = parseFloat(getComputedStyle(label).fontSize), pf = parseFloat(getComputedStyle(preis).fontSize);
    const lb = breite(label), pb = breite(preis);
    if (!lb || !pb) return;
    // Erst die Zeile an den Preis angleichen (höchstens doppelt so groß), sonst den Preis an die Zeile (höchstens 90 % der Karte).
    const lfNeu = Math.min(lf * 2, lf * pb / lb);
    label.style.fontSize = `${lfNeu}px`;
    const lbNeu = breite(label);
    if (lbNeu > pb * 1.05) preis.style.fontSize = `${Math.min(pf * Math.min(lbNeu, innen * 0.9) / pb, pf * 1.6)}px`;
    if (breite(label) > innen) label.style.fontSize = `${lfNeu * innen / breite(label) * 0.98}px`;
  }).observe(karte);
}

// Rechenweg als Balken: Grundpreis, Marke und Material in eigenen Farben, darunter die Zeilen dazu.
const ARTEN = { grund: 'Grundpreis', marke: 'Marke', material: 'Material' };
function rechenweg(r) {
  const summe = (art) => r.posten.filter((p) => p.art === art).reduce((x, p) => x + (p.betrag ?? 0), 0);
  const teile = ['grund', 'marke', 'material'].map((art) => ({ art, betrag: summe(art) })).filter((x) => x.betrag > 0.004);
  const gesamt = teile.reduce((x, p) => x + p.betrag, 0) || 1;
  return h('div', { class: 'rechenweg' },
    h('h3', {}, 'So kommt der Preis zustande'),
    h('div', { class: 'balken', role: 'img', 'aria-label': teile.map((p) => `${ARTEN[p.art]} ${euro(p.betrag)}`).join(', ') },
      teile.map((p) => h('span', { class: `balken-teil balken-${p.art}`, style: `flex-grow:${p.betrag / gesamt}` },
        h('span', { class: 'balken-text' }, euro(p.betrag))))),
    h('ul', { class: 'rechenweg-liste' }, r.posten.map((p) => h('li', { class: `posten posten-${p.art ?? 'sonst'}` },
      h('span', { class: 'posten-punkt', 'aria-hidden': 'true' }),
      h('span', { class: 'posten-label' }, p.label),
      h('span', { class: 'posten-wert' }, p.wert)))),
    r.hinweise.map((t) => h('p', { class: 'warnung' }, t)),
    s.marke?.absprache && h('div', { class: 'aktionen aktionen-links' }, u.lensKnopf()),
    s.marke?.absprache && u.lensHilfe());
}

// Auf dem Handy: Tipp auf die Preisleiste zeigt den Rechenweg als Blatt von unten.
function blatt(klasse, titel) {
  const d = h('dialog', { class: `blatt ${klasse}`, 'aria-label': titel });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  return d;
}
function zeigeRechenwegBlatt() {
  if (!s.teil) return;
  const d = blatt('rechenweg-blatt', 'Preis und Rechenweg');
  leere(d, h('div', { class: 'blatt-kopf' }, h('span', { class: 'blatt-griff', 'aria-hidden': 'true' }), h('h2', {}, 'Preis'),
    h('button', { type: 'button', class: 'loeschen', 'aria-label': 'Schließen', onclick: () => d.close() }, '✕')),
  h('div', { class: 'blatt-inhalt' }, preisSpalteInhalt()));
  d.showModal();
}

// ---------- Daumenleiste unten ----------
const SYMBOL = {
  zurueck: '<path d="M15 5l-7 7 7 7"/>',
  suchen: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  neu: '<path d="M12 5v14M5 12h14"/>',
};
const symbol = (name) => {
  const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s2.setAttribute('viewBox', '0 0 24 24'); s2.setAttribute('width', '26'); s2.setAttribute('height', '26'); s2.setAttribute('aria-hidden', 'true');
  s2.setAttribute('fill', 'none'); s2.setAttribute('stroke', 'currentColor'); s2.setAttribute('stroke-width', '2'); s2.setAttribute('stroke-linecap', 'round'); s2.setAttribute('stroke-linejoin', 'round');
  s2.innerHTML = SYMBOL[name];
  return s2;
};
// Carsten 30.11.2026: Unten steht neben „Zurück“ die Auswahl mit dem Preis (vorher das Suchfeld,
// die Suche ist jetzt oben rechts im Kopf). Kräftiger Farbton; auf der Preisseite entfällt sie (Preis steht oben).
function setzePreisleiste(leiste) {
  leiste.hidden = !s.teil; // Carsten 30.11.2026: frei lassen, solange nichts gewählt ist.
  leiste.classList.toggle('preis-offen', Boolean(s.marke?.absprache));
}
function daumenleiste(mitLeiste = true) {
  const knopf = (name, text, onclick, aus = false) => h('button', { type: 'button', class: `daumen-knopf daumen-${name}`, onclick, disabled: aus }, symbol(name), h('span', {}, text));
  const anfang = !(tiefe > 0);
  // Carsten 30.11.2026: Auf der ersten Seite keine Fußleiste, damit alle Oberkategorien zu sehen sind.
  // Nicht an der Verlaufstiefe festmachen: nach „Nächstes Kleidungsstück“ ist die Tiefe > 0 (iPhone, Carsten 30.11.).
  if (s.schritt === 'teil' && !s.teil && !ober) return null;
  let leiste = null;
  if (mitLeiste) {
    leiste = h('button', { type: 'button', class: 'preisleiste', onclick: zeigeRechenwegBlatt, 'aria-label': 'Preis und Rechenweg zeigen' }, preisleisteInhalt());
    setzePreisleiste(leiste);
  }
  return h('nav', { class: 'daumenleiste', 'aria-label': 'Bedienung' },
    knopf('zurueck', 'Zurück', () => history.back(), anfang), leiste);
}

// Lupe oben rechts im Kopf (Carsten 30.11.2026) öffnet die Suche.
document.addEventListener('click', (e) => { if (e.target.closest?.('#such-knopf') && daten) oeffneSuche(); });

function renderUebersicht(liste, index) {
  return h('nav', { class: 'uebersicht', 'aria-label': 'Ihre Auswahl' },
    h('ol', { tabindex: '0', 'aria-label': 'Schritte' }, liste.map((x, i) => {
      const erreichbar = i <= index || x.fertig || liste.slice(0, i).every((y) => y.fertig);
      return h('li', { class: `schritt-chip${i === index ? ' aktiv' : ''}${x.fertig ? ' fertig' : ''}` },
        h('button', { type: 'button', disabled: !erreichbar || i === index, onclick: () => gehe(x.id), 'aria-current': i === index ? 'step' : null },
          h('span', { class: 'nr' }, x.fertig ? '✓' : i + 1),
          h('span', { class: 'chip-text' }, h('span', { class: 'chip-label' }, x.kurz), x.fertig && x.wert && h('span', { class: 'chip-wert' }, x.wert))));
    })));
}

function kopf(schritt, zurueck) {
  return h('div', { class: 'schritt-kopf' },
    zurueck && h('button', { type: 'button', class: 'zurueck', onclick: zurueck, 'aria-label': 'Zurück' }, '‹'),
    h('h2', {}, schritt.titel));
}

// Buchstaben-Zeilen kleben unter Kopfzeile und Schrittleiste. Die Höhe hängt von Gerät und Schriftgröße ab.
function klebeOben() {
  const kopf = document.querySelector('.kopf');
  const leiste = document.querySelector('.ordner .uebersicht');
  const buehne = document.querySelector('.ordner .buehne');
  if (!kopf || !buehne) return;
  // Auf dem Handy scrollt der Kopf mit weg: dann kleben die Buchstaben ganz oben.
  let oben = getComputedStyle(kopf).position === 'sticky' ? kopf.offsetHeight : 0;
  if (leiste && getComputedStyle(leiste).position === 'sticky' && leiste.offsetWidth >= buehne.offsetWidth * 0.8) {
    oben = Math.max(oben, (parseFloat(getComputedStyle(leiste).top) || 0) + leiste.offsetHeight);
  }
  document.documentElement.style.setProperty('--klebe-oben', `${Math.round(oben)}px`);
}
addEventListener('resize', () => requestAnimationFrame(klebeOben));

// ---------- Eine Suche für alles ----------
// Treffer für jede Wortgruppe zusammenführen: „esprit bluse“ findet Blusen und Marken mit Esprit.
function trefferListe(liste, texte, mindestens, abdeckung) {
  const best = new Map();
  for (const text of texte) {
    const woerter = text.split(/\s+/).filter(Boolean);
    const stuecke = [text, ...woerter, ...woerter.slice(1).map((w, i) => `${woerter[i]} ${w}`)];
    for (const st of stuecke) {
      for (const t of finde(liste, st, mindestens, abdeckung)) {
        if ((best.get(t.x)?.wert ?? 0) < t.wert) best.set(t.x, t);
      }
    }
  }
  // Ein gesagtes Wort steht genau so im Namen („Esprit“ → „edc by Esprit“): immer mit anbieten.
  const woerter = new Set(texte.flatMap((t) => einfach(t).split(' ')).filter((w) => w.length >= 4));
  for (const x of liste) {
    if ((best.get(x)?.wert ?? 0) >= 0.9) continue;
    if (einfach(x.name).split(/[ /-]+/).some((w) => woerter.has(w))) best.set(x, { x, wert: 0.9 });
  }
  return [...best.values()].sort((a, b) => b.wert - a.wert || a.x.name.length - b.x.name.length);
}

function uebernimm({ teil, marke, fremdeMarke }) {
  // Nach einem fertigen Preis ist alles Neue ein neues Kleidungsstück.
  if (s.schritt === 'ergebnis' || s.schritt === 'neuware' || s.schritt === 'lens') s = neu();
  if (teil && s.teil?.id !== teil.id) {
    // Anderes Kleidungsstück: Material neu wählen, Marke nur behalten, wenn keine neue genannt ist.
    Object.assign(s, { teil, gefeiert: null, materialien: {}, materialGesetzt: false });
  }
  if (marke || fremdeMarke) { s.marke = marke ?? null; s.markeGesetzt = true; }
  // „Esprit Bluse“ mit einer Marke, die nicht im Ordner steht: für die Liste „Nicht gefunden“ merken.
  if (typeof fremdeMarke === 'string' && !daten.marken.some((m) => einfach(m.name).split(/[ /-]+/).includes(einfach(fremdeMarke)))) {
    meldeNichtGefunden(fremdeMarke, 'marke');
  }
  document.querySelector('.such-blatt')?.close();
  u.sprich([teil?.name, marke?.name].filter(Boolean).join(', '));
  gehe(!s.teil ? 'teil' : !s.markeGesetzt ? 'marke' : s.materialGesetzt ? 'ergebnis' : 'material');
}

function oeffneSuche() {
  const d = blatt('such-blatt', 'Suchen');
  const ergebnis = h('div', { class: 'such-ergebnis' });
  let alternativen = [];
  const feld = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Suche, z. B. Bluse Zara', 'aria-label': 'Kleidungsstück oder Marke suchen',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'search',
    oninput: () => { alternativen = []; zeichne(); },
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const erster = ergebnis.querySelector('.such-erkannt button, .kachel');
      if (erster) erster.click(); else festhalten();
    },
  });
  const preisVon = (teil, marke) => { const r = berechneOrdnerPreis(daten, { teil, marke, materialien: {} }); return spanne(r.von, r.bis, r.ab); };

  // Ist eine Marke erkannt („Jack Wolfskin …“), nimmt jedes angetippte Kleidungsstück sie mit.
  const kachelTeil = (t, mit = null) => u.kachel({ titel: umbruch(t.name), icon: `icons/ordner/${t.id}.svg`,
    unter: mit?.marke ? preisVon(t, mit.marke) : spanne(t.von, t.bis, t.ab), klasse: 'kachel-ordner',
    onclick: () => uebernimm(mit && (mit.marke || mit.fremdeMarke) ? { teil: t, marke: mit.marke, fremdeMarke: mit.fremdeMarke } : { teil: t }) });
  const kachelMarke = (m) => u.kachel({ titel: umbruch(m.name), unter: m.absprache ? 'A = Absprache' : `Aufschlag ${markenBadge(m)}`, klasse: m.absprache ? 'kachel-absprache' : '', onclick: () => uebernimm({ marke: m }) });

  function zeichne() {
    const text = feld.value.trim();
    if (!text) {
      verwerfen();
      const z = zuletzt(daten, 4);
      const ht = haeufigAn() ? haeufig(daten.teile, 'teile', 6) : [];
      const hm = haeufigAn() ? haeufig(daten.marken, 'marken', 6) : [];
      leere(ergebnis,
        !z.length && !ht.length && h('p', { class: 'erklaerung' }, 'Tippen, zum Beispiel „Esprit Bluse“ oder „Jack Wolfskin Winterjacke“. Tippfehler und ungefähre Namen erkennt die Suche auch.'),
        z.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Zuletzt'),
          h('div', { class: 'such-zuletzt' }, z.map((x) => h('button', { type: 'button', class: 'such-zeile', onclick: () => uebernimm({ teil: x.teil, marke: x.marke, fremdeMarke: !x.marke }) },
            h('span', {}, x.teil.name, h('small', {}, x.marke ? x.marke.name : 'ohne Marke')), h('strong', {}, preisVon(x.teil, x.marke)))))],
        ht.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufige Kleidungsstücke'), h('div', { class: 'kacheln kacheln-kompakt' }, ht.map(kachelTeil))],
        hm.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufige Marken'), h('div', { class: 'kacheln kacheln-kompakt' }, hm.map(kachelMarke))]);
      return;
    }
    const texte = [text, ...alternativen.filter((a) => a !== text)];
    // Bester Vorschlag: Marke und Kleidungsstück zugleich.
    const erkannt = texte.map((x) => erkenne(daten, x)).filter(Boolean).sort((a, b) => b.wert - a.wert)[0];
    const teile = trefferListe(daten.teile, texte, 0.62).slice(0, 8);
    const marken = trefferListe(daten.marken, texte, 0.72, 0.3).slice(0, 8);
    const sicher = erkannt && erkannt.wert >= 0.88;
    // „Esprit“ steht nicht im Ordner, „edc by Esprit“ schon: dann darauf hinweisen statt nur „ohne Aufschlag“.
    const aehnlicheMarke = (w) => daten.marken.find((m) => einfach(m.name).split(/[ /-]+/).includes(einfach(w)));
    const markeZeile = (e) => (e.marke ? e.marke.name
      : e.fremdeMarke ? (aehnlicheMarke(e.fremdeMarke)
        ? `„${e.fremdeMarke}“ steht so nicht im Ordner. Meinst du „${aehnlicheMarke(e.fremdeMarke).name}“? Unten bei Marken antippen.`
        : `„${e.fremdeMarke}“ steht nicht im Ordner: ohne Markenaufschlag`)
        : 'Marke wählst du als Nächstes');
    // Nichts gefunden: vormerken, gezählt wird erst beim Schließen, ✕, Enter oder Weitergehen.
    if (!erkannt && !teile.length && !marken.length) vormerken(text, 'unbekannt'); else verwerfen();
    const auswahlIds = new Set(erkannt?.mehrdeutig ? erkannt.auswahl.map((t) => t.id) : []);
    leere(ergebnis,
      // Allgemeines Wort wie „Jacke“: Marke ist klar, das genaue Kleidungsstück wählt man selbst.
      erkannt?.mehrdeutig && h('div', { class: 'such-erkannt such-erkannt-auswahl' },
        h('p', { class: 'such-erkannt-titel' }, sicher ? 'Erkannt' : 'Meintest du?'),
        h('p', { class: 'such-erkannt-marke' }, markeZeile(erkannt)),
        h('p', { class: 'such-erkannt-frage' }, 'Welches Kleidungsstück genau?'),
        h('div', { class: 'kacheln kacheln-kompakt' }, erkannt.auswahl.map((t) => u.kachel({
          titel: umbruch(t.name), icon: `icons/ordner/${t.id}.svg`, unter: preisVon(t, erkannt.marke), klasse: 'kachel-ordner',
          onclick: () => uebernimm({ ...erkannt, teil: t }) })))),
      erkannt?.teil && !erkannt.mehrdeutig && h('div', { class: 'such-erkannt' },
        h('p', { class: 'such-erkannt-titel' }, sicher ? 'Erkannt' : 'Meintest du?'),
        h('button', { type: 'button', class: 'such-erkannt-knopf', onclick: () => uebernimm(erkannt) },
          h('span', { class: 'such-erkannt-was' }, erkannt.teil.name,
            h('small', {}, markeZeile(erkannt))),
          h('strong', {}, preisVon(erkannt.teil, erkannt.marke)),
          h('span', { class: 'such-erkannt-ok' }, 'Übernehmen'))),
      erkannt && !erkannt.teil && erkannt.marke && h('div', { class: 'such-erkannt' },
        h('p', { class: 'such-erkannt-titel' }, sicher ? 'Marke erkannt' : 'Meintest du die Marke?'),
        h('button', { type: 'button', class: 'such-erkannt-knopf', onclick: () => uebernimm(erkannt) },
          h('span', { class: 'such-erkannt-was' }, erkannt.marke.name, h('small', {}, 'Danach das Kleidungsstück wählen')),
          h('strong', {}, erkannt.marke.absprache ? 'A' : markenBadge(erkannt.marke)),
          h('span', { class: 'such-erkannt-ok' }, 'Übernehmen'))),
      teile.some((x) => !auswahlIds.has(x.x.id)) && [h('h3', { class: 'zwischentitel' }, sicher ? 'Weitere Kleidungsstücke' : 'Kleidungsstücke'),
        h('div', { class: 'kacheln kacheln-kompakt' }, teile.filter((x) => !auswahlIds.has(x.x.id)).map((x) => kachelTeil(x.x, erkannt)))],
      marken.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Marken'), h('div', { class: 'kacheln kacheln-kompakt' }, marken.map((x) => kachelMarke(x.x)))],
      !erkannt && !teile.length && !marken.length && h('p', { class: 'erklaerung' }, `Zu „${text}“ passt nichts. Anders schreiben oder über die Liste wählen. Marken, die nicht im Ordner stehen, haben keinen Aufschlag.`));
  }

  leere(d,
    h('div', { class: 'blatt-kopf' }, h('span', { class: 'blatt-griff', 'aria-hidden': 'true' }), h('h2', {}, 'Suchen'),
      h('button', { type: 'button', class: 'loeschen', 'aria-label': 'Schließen', onclick: () => d.close() }, '✕')),
    h('div', { class: 'such-zeile-oben' }, mitX(feld, () => { festhalten(); alternativen = []; zeichne(); feld.focus(); })),
    h('div', { class: 'blatt-inhalt' }, ergebnis));
  d.addEventListener('close', festhalten, { once: true });
  zeichne();
  d.showModal();
  feld.focus();
}

// ---------- Teil ----------
function renderTeil(schritt) {
  const ergebnis = h('div', { class: 'ordner-teile' });
  const waehle = (t) => {
    if (s.teil?.id !== t.id) s.gefeiert = null;
    s.teil = t;
    u.sprich(t.name);
    gehe(s.markeGesetzt ? (s.materialGesetzt ? 'ergebnis' : 'material') : 'marke');
  };
  const tile = (t) => {
    const k = u.kachel({ titel: umbruch(t.name), icon: `icons/ordner/${t.id}.svg`, unter: spanne(t.von, t.bis, t.ab), aktiv: s.teil?.id === t.id, klasse: 'kachel-ordner', onclick: () => waehle(t) });
    // Neu angelegte Teile haben noch kein Bild: dann ohne Bild zeigen.
    k.querySelector('img')?.addEventListener('error', (e) => e.target.closest('.kachel-icon')?.remove());
    return k;
  };
  // Einstellung geändert: zurück zur Übersicht.
  if (mitOber !== oberkategorienAn()) { mitOber = oberkategorienAn(); ober = null; }
  // Carsten 29.11.2026: Vintage und Textil sind eigene Kategorien unten in der Liste, kein Umschalter „Kategorie A–Z“ mehr.
  bereich = 'teile';
  const sonder = daten.bereiche.filter((b) => b.id !== 'teile').map((b) => ({
    id: b.id, name: b.name, sonder: true, teile: daten.teile.filter((t) => t.bereich === b.id).map((t) => t.id) }));
  const teile = daten.teile.filter((t) => t.bereich === 'teile');
  const gruppen = new Map();
  for (const t of teile) {
    const b = bereich === 'teile' ? buchstabe(t.name) : '';
    if (!gruppen.has(b)) gruppen.set(b, []);
    gruppen.get(b).push(t);
  }
  // Nachgetragene Teile (handschriftlich) stehen in der Datei hinten: Gruppen nach Buchstaben sortieren.
  const sortiert = [...gruppen].sort(([a], [b]) => a.localeCompare(b, 'de'));
  const buchstaben = sortiert.map(([b]) => b).filter(Boolean);
  const springe = (b) => {
    if (teilSuche) { teilSuche = ''; suche.value = ''; zeichne(); }
    document.getElementById(`teile-${b}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    u.sprich(`Kleidungsstücke mit ${b}`);
  };
  const zeichne = () => {
    if (teilSuche) {
      const treffer = trefferListe(daten.teile, [teilSuche], 0.58).map((x) => x.x);
      leere(ergebnis,
        h('h3', { class: 'zwischentitel' }, `Treffer für „${teilSuche}“`, treffer.length > 0 && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
        treffer.length
          ? h('div', { class: 'kacheln kacheln-kompakt' }, treffer.slice(0, 60).map((t) => {
            const k = tile(t);
            if (t.bereich !== 'teile') k.querySelector('.kachel-unter').textContent += ` · ${daten.bereiche.find((b) => b.id === t.bereich)?.name}`;
            return k;
          }))
          : h('p', { class: 'erklaerung' }, 'Nichts gefunden. Anders schreiben oder über die Liste wählen. Bei besonderen Kleidungsstücken den Preis bitte nach fachkundiger Beurteilung festlegen.'));
      return;
    }
    const oberliste = mitOber && daten.oberkategorien?.length ? [...daten.oberkategorien, ...sonder].sort((a, b) => a.name.localeCompare(b.name, 'de')) : [];
    const zurUebersicht = () => h('button', { type: 'button', class: 'knopf knopf-leise ober-zurueck', onclick: () => waehleOber(null) }, '‹ Alle Kategorien');
    const oft = haeufigAn() && bereich === 'teile' && !ober ? haeufig(daten.teile, 'teile', 6) : [];
    const oftZeile = oft.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufig bei dir'), h('div', { class: 'kacheln kacheln-kompakt ordner-haeufig' }, oft.map(tile))];
    if (oberliste.length && !ober) {
      // Stufe 1: Oberkategorien. Ein Kleidungsstück darf in mehreren stecken.
      leere(ergebnis,
        oftZeile,
        oft.length > 0 && h('h3', { class: 'zwischentitel' }, 'Alle Oberkategorien'),
        h('div', { class: 'kacheln ordner-ober' }, oberliste.map((o) => u.kachel({
          titel: o.name, icon: `icons/ordner/ober-${o.id}.svg`, onclick: () => waehleOber(o.id) }))),
        h('div', { class: 'kacheln kacheln-schnell ordner-alle' },
          u.kachel({ titel: 'Zeige alle Kleidungsstücke A–Z als Liste an', icon: beereSymbol('liste'), klasse: 'kachel-neutral', onclick: () => waehleOber('alle') })));
      return;
    }
    const gewaehlt = oberliste.find((o) => o.id === ober);
    if (gewaehlt) {
      // Stufe 2: die Kleidungsstücke dieser Oberkategorie, alphabetisch.
      const liste = gewaehlt.teile.map((id) => daten.teile.find((t) => t.id === id)).filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
      leere(ergebnis,
        zurUebersicht(),
        gewaehlt.id === 'vintage' && daten.hinweise?.vintage && h('p', { class: 'hinweisband', role: 'note' }, daten.hinweise.vintage),
        h('section', { class: 'ordner-gruppe', 'aria-label': gewaehlt.name },
          h('h3', { class: 'ordner-buchstabe' }, gewaehlt.name),
          h('div', { class: 'kacheln kacheln-kompakt' }, liste.map(tile))));
      requestAnimationFrame(klebeOben);
      return;
    }
    leere(ergebnis,
      oberliste.length > 0 && zurUebersicht(),
      !oberliste.length && oftZeile,
      sortiert.map(([b, liste]) => h('section', { class: b ? 'ordner-gruppe' : null, 'aria-label': b ? `Kleidungsstücke mit ${b}` : null },
        b && h('h3', { class: 'ordner-buchstabe', id: `teile-${b}` }, b),
        h('div', { class: 'kacheln kacheln-kompakt' }, liste.map(tile)))),
      // Ohne Oberkategorien: Vintage und Textil als eigene Abschnitte am Ende der langen Liste.
      !oberliste.length && sonder.map((o) => h('section', { class: 'ordner-gruppe', 'aria-label': o.name },
        h('h3', { class: 'ordner-buchstabe', id: `teile-${o.id}` }, o.name),
        o.id === 'vintage' && daten.hinweise?.vintage && h('p', { class: 'hinweisband', role: 'note' }, daten.hinweise.vintage),
        h('div', { class: 'kacheln kacheln-kompakt' }, o.teile.map((id) => daten.teile.find((t) => t.id === id)).filter(Boolean)
          .sort((a, b) => a.name.localeCompare(b.name, 'de')).map(tile)))));
    requestAnimationFrame(klebeOben);
  };
  const waehleOber = (id) => {
    ober = id;
    merke();
    // Vorlesen: sagen, wo man jetzt ist.
    u.sprich(id === 'alle' ? 'Alle Kleidungsstücke von A bis Z' : id ? [...(daten.oberkategorien ?? []), ...sonder].find((o) => o.id === id)?.name?.replace('&', 'und') : 'Alle Kategorien');
    // Nach dem Wechsel die Liste oben zeigen, nicht irgendwo mitten drin.
    zeige(id ? 'vor' : 'zurueck', () => requestAnimationFrame(() => document.querySelector('.ordner-teile')?.scrollIntoView({ block: 'start' })));
  };
  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Suchen, z. B. Bluse', value: teilSuche, 'aria-label': 'Kategorie suchen',
    autocomplete: 'off', enterkeyhint: 'search',
    oninput: (e) => { teilSuche = e.target.value; zeichne(); },
  });
  zeichne();
  return [kopf(schritt),
    h('div', { class: 'kacheln kacheln-schnell ordner-schnell' },
      u.kachel({ titel: 'Neuware mit Etikett', icon: '🏷️', klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('neuware'); } }),
      u.kachel({ titel: 'Suche mit Google Lens', icon: beereSymbol('kamera'), klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('lens'); } })),
    // A–Z-Leiste nur in der langen Liste.
    buchstaben.length > 1 && (ober === 'alle' || !mitOber || !daten.oberkategorien?.length) && h('div', { class: 'abc abc-sprung', role: 'group', 'aria-label': 'Zu Anfangsbuchstabe springen' },
      buchstaben.map((b) => h('button', { type: 'button', class: 'abc-knopf', 'aria-label': `Zu Kleidungsstücken mit ${b}`, onclick: () => springe(b) }, b))),
    // Carsten 29.11.2026: kein eigenes Suchfeld mehr hier, gesucht wird über „Suchen“ in der Leiste unten.
    ergebnis];
}

// ---------- Marke ----------
function renderMarke(schritt) {
  const ergebnisse = h('div', { class: 'marken-ergebnisse' });
  const waehle = (m) => { Object.assign(s, { marke: m, markeGesetzt: true }); u.sprich(m ? m.name : 'Ohne Marke'); gehe(s.materialGesetzt ? 'ergebnis' : 'material'); };
  // Carsten 29.11.2026: gleich groß wie „Neuware mit Etikett“ / „Suche mit Google Lens“, einzeilig nebeneinander.
  const schnell = () => h('div', { class: 'kacheln kacheln-schnell ordner-schnell' },
    u.kachel({ titel: 'Ohne Marke', unter: 'kein Markenaufschlag', icon: beereSymbol('frage'), klasse: 'kachel-neutral',
      aktiv: s.markeGesetzt && !s.marke, onclick: () => waehle(null) }),
    u.kachel({ titel: 'Google Lens', unter: 'Neupreis nachsehen', icon: beereSymbol('kamera'), klasse: 'kachel-neutral',
      onclick: () => { s.neupreis = null; gehe('lens'); } }));
  // Ganze Liste A–Z mit klebenden Buchstaben-Zeilen. Die Leiste oben springt zum Buchstaben.
  const gruppen = new Map();
  for (const m of [...daten.marken].sort((x, y) => x.name.localeCompare(y.name, 'de'))) {
    const b = buchstabe(m.name);
    if (!gruppen.has(b)) gruppen.set(b, []);
    gruppen.get(b).push(m);
  }
  const reihenfolge = [...gruppen.keys()].sort((x, y) => (x === '#') - (y === '#') || x.localeCompare(y, 'de'));
  const kachelFuer = (m) => u.kachel({
    titel: umbruch(m.name), unter: m.absprache ? 'A = Absprache' : `Aufschlag ${markenBadge(m)}`, aktiv: s.marke?.id === m.id,
    klasse: m.absprache ? 'kachel-absprache' : '', onclick: () => waehle(m) });
  const springe = (b) => {
    if (markenSuche) { markenSuche = ''; suche.value = ''; zeichne(); }
    document.getElementById(`marken-${b === '#' ? 'ziffer' : b}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    u.sprich(b === '#' ? 'Marken mit Ziffer' : `Marken mit ${b}`);
  };
  const leiste = h('div', { class: 'abc', role: 'group', 'aria-label': 'Zu Anfangsbuchstabe springen' },
    [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map((b) => h('button', {
      type: 'button', class: 'abc-knopf', disabled: !gruppen.has(b),
      'aria-label': b === '#' ? 'Zu Marken mit Ziffer' : `Zu Marken mit ${b}`, onclick: () => springe(b),
    }, b)));
  const zeichne = () => {
    if (markenSuche) {
      const treffer = trefferListe(daten.marken, [markenSuche], 0.62, 0.2).map((x) => x.x).slice(0, 40);
      if (treffer.length) verwerfen(); else vormerken(markenSuche, 'marke');
      leere(ergebnisse,
        h('h3', { class: 'zwischentitel' }, `Treffer für „${markenSuche}“`, treffer.length > 0 && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
        treffer.length
          ? h('div', { class: 'kacheln kacheln-kompakt' }, treffer.map(kachelFuer))
          : h('p', { class: 'erklaerung' }, 'Diese Marke steht nicht im Ordner, auch nicht mit ähnlichem Namen. Dann „Ohne Marke“ nehmen: Sie hat keinen Aufschlag. Bei Zweifel mit Google Lens den Neupreis prüfen.'),
        h('div', { class: 'marken-schnell marken-schnell-unten' }, schnell()));
      return;
    }
    verwerfen();
    const oft = haeufigAn() ? haeufig(daten.marken, 'marken', 6) : [];
    leere(ergebnisse,
      oft.length > 0 && h('section', { class: 'ordner-gruppe', 'aria-label': 'Häufig bei dir' },
        h('h3', { class: 'zwischentitel' }, 'Häufig bei dir'), h('div', { class: 'kacheln kacheln-kompakt' }, oft.map(kachelFuer))),
      reihenfolge.map((b) => {
        const liste = gruppen.get(b);
        return h('section', { class: 'ordner-gruppe', 'aria-label': b === '#' ? 'Marken mit Ziffer' : `Marken mit ${b}` },
          h('h3', { class: 'ordner-buchstabe', id: `marken-${b === '#' ? 'ziffer' : b}` }, b === '#' ? '0–9' : b),
          h('div', { class: 'kacheln kacheln-kompakt' }, liste.map(kachelFuer)));
      }),
      h('div', { class: 'marken-schnell marken-schnell-unten' }, schnell()));
    requestAnimationFrame(klebeOben);
  };
  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Marke suchen', value: markenSuche, 'aria-label': 'Marke suchen',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'search',
    oninput: (e) => { markenSuche = e.target.value; zeichne(); },
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      const t = trefferListe(daten.marken, [markenSuche], 0.62, 0.2);
      if (t.length === 1 || (t[0] && t[0].wert >= 0.95 && (t[1]?.wert ?? 0) < 0.9)) waehle(t[0].x);
      if (!t.length) festhalten();
      e.target.blur();
    },
  });
  zeichne();
  // Carsten 29.11.2026: kleine quadratische Lupe links neben „Ohne Marke“. Ein Tipp klappt das Suchfeld über die ganze Breite auf,
  // das ✕ klappt es wieder zu. So bleiben Lupe, „Ohne Marke“ und „Google Lens“ in einer Reihe.
  const oben = h('div', { class: 'marken-oben' });
  const lupe = h('button', { type: 'button', class: 'lupe-knopf', 'aria-label': 'Marke suchen', 'aria-expanded': 'false' });
  lupe.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
  const zu = h('button', { type: 'button', class: 'feld-leeren marken-suche-zu', 'aria-label': 'Suche schließen' }, '✕');
  const feldZeile = h('div', { class: 'feld-mit-x such-mit-x marken-suchfeld' }, suche, zu);
  const auf = (offen) => {
    leere(oben, offen ? feldZeile : [lupe, schnell()]);
    oben.classList.toggle('offen', offen);
    if (offen) suche.focus(); else lupe.focus({ preventScroll: true });
  };
  lupe.addEventListener('click', () => auf(true));
  zu.addEventListener('click', () => { festhalten(); suche.value = ''; markenSuche = ''; zeichne(); auf(false); });
  auf(Boolean(markenSuche));
  // Lupe immer quadratisch und genau so hoch wie „Ohne Marke“/„Google Lens“, damit alle drei auf einer Linie stehen.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      // Verhältnis aus Höhe und Breite der Lupe selbst, so stört die Schriftgrößen-Vergrößerung (zoom) nicht.
      const r = lupe.isConnected && lupe.getBoundingClientRect();
      if (r && r.width && Math.abs(r.height - r.width) > 0.5) lupe.style.width = `${parseFloat(getComputedStyle(lupe).width) * (r.height / r.width)}px`;
    }).observe(oben);
  }
  if (!markenSuche) document.activeElement?.blur?.();
  return [kopf(schritt, () => gehe('teil')), h('div', { class: 'marken-schnell' }, oben),
    // Carsten 29.11.2026: Hinweis mit Info-Zeichen über den Buchstaben.
    h('p', { class: 'info-hinweis' }, h('span', { class: 'info-zeichen', 'aria-hidden': 'true' }, 'i'), h('span', {}, 'Zum Suchen der Marke den Anfangsbuchstaben antippen oder nach unten scrollen.')),
    leiste, ergebnisse]; // Suchfeld unter den Buchstaben entfernt (Carsten 29.11.2026), gesucht wird unten in der Daumenleiste.
}

// ---------- Material ----------
function renderMaterial(schritt) {
  const summe = h('p', { class: 'material-summe', 'aria-live': 'polite' });
  const zeigeSumme = () => {
    const betrag = Object.entries(s.materialien).reduce((x, [id, a]) => x + (daten.materialien.find((m) => m.id === id)?.aufschlag ?? 0) * a / 100, 0);
    leere(summe, 'Materialaufschlag: ', h('strong', {}, `+${euro(betrag)}`));
    aktualisierePreis();
  };
  const zeilen = daten.materialien.map((m) => {
    const wert = h('output', { class: 'ordner-anteil' }, `${s.materialien[m.id] ?? 0} %`);
    // Schnellwahl von klein nach groß. Ein zweiter Tipp auf den gewählten Wert setzt wieder auf 0 %.
    const knoepfe = [20, 50, 80, 100].map((a) => h('button', { type: 'button', class: 'knopf knopf-leise knopf-klein', 'aria-pressed': 'false', onclick: () => {
      regler.value = Number(regler.value) === a ? 0 : a; regler.dispatchEvent(new Event('input'));
      sage();
    } }, `${a} %`));
    const markiere = (a) => knoepfe.forEach((k) => {
      const an = k.textContent === `${a} %`;
      k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an));
    });
    // Vorlesen: den gewählten Anteil einmal ansagen (beim Regler erst nach dem Loslassen).
    const sage = () => u.sprich(`${regler.value} Prozent ${m.name}`);
    const regler = h('input', {
      onchange: () => sage(),
      type: 'range', min: 0, max: 100, step: 10, value: s.materialien[m.id] ?? 0, 'aria-label': `Anteil ${m.name} in Prozent`,
      oninput: (e) => {
        const a = Number(e.target.value);
        if (a > 0) s.materialien[m.id] = a; else delete s.materialien[m.id];
        wert.textContent = `${a} %`;
        e.target.style.setProperty('--wert', `${a}%`);
        markiere(a);
        weiter.classList.toggle('aus', a === 0);
        zeigeSumme();
      },
    });
    // Carsten 29.11.2026 (Variante A): Pfeilfeld rechts an jeder Karte führt direkt zum Preis,
    // damit man nicht bis „Weiter zum Preis“ wischen muss. Bei 0 % gilt dann 100 % dieses Materials.
    const weiter = pfeilFeld('button');
    weiter.type = 'button';
    weiter.classList.add('material-weiter');
    weiter.setAttribute('aria-label', `Mit ${m.name} weiter zum Preis`);
    weiter.addEventListener('click', () => {
      if (!(s.materialien[m.id] > 0)) s.materialien[m.id] = 100;
      s.materialGesetzt = true; gehe('ergebnis');
    });
    weiter.classList.toggle('aus', !(s.materialien[m.id] > 0));
    markiere(s.materialien[m.id] ?? 0);
    regler.style.setProperty('--wert', `${s.materialien[m.id] ?? 0}%`);
    // Carsten 30.11.2026 (Variante C): Material erst ankreuzen, dann erscheinen Regler und Prozent-Knöpfe
    // (Vorgabe 100 %). So bleibt die Seite kurz. Erneutes Antippen nimmt das Material wieder heraus.
    const box = h('span', { class: 'material-box', 'aria-hidden': 'true' });
    box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const karte = h('div', { class: 'ordner-material ordner-material-mit-pfeil ordner-material-ankreuzen' });
    const kopfKnopf = h('button', { type: 'button', class: 'ordner-material-kopf', role: 'checkbox', onclick: () => {
      const auf = !karte.classList.contains('offen');
      setzeOffen(auf);
      regler.value = auf ? 100 : 0; regler.dispatchEvent(new Event('input'));
      if (auf) sage(); else u.sprich(`${m.name} entfernt`);
    } }, box, h('strong', {}, m.name), h('span', { class: 'kachel-unter' }, `+${euro(m.aufschlag)} bei 100 %`));
    const setzeOffen = (auf) => {
      karte.classList.toggle('offen', auf);
      kopfKnopf.setAttribute('aria-checked', String(auf));
      kopfKnopf.setAttribute('aria-expanded', String(auf));
    };
    setzeOffen(s.materialien[m.id] > 0);
    karte.append(weiter, kopfKnopf,
      h('div', { class: 'material-anteil' },
        h('p', { class: 'material-frage' }, h('span', {}, 'Wie viel Prozent?'), wert),
        regler,
        h('div', { class: 'ordner-schnellanteil' }, knoepfe)));
    return karte;
  });
  zeigeSumme();
  const keins = () => { s.materialien = {}; s.materialGesetzt = true; gehe('ergebnis'); };
  return [kopf(schritt, () => gehe('marke')),
    // Der häufigste Fall zuerst: ein Tipp, und es geht direkt zum Preis.
    h('button', { type: 'button', class: 'ordner-kein-material', onclick: keins },
      h('span', { class: 'ordner-kein-material-text' }, h('strong', {}, 'Kein besonderes Material'), h('span', {}, 'Weiter zum Preis')),
      pfeilFeld()),
    h('p', { class: 'info-hinweis material-info' }, h('span', { class: 'info-zeichen', 'aria-hidden': 'true' }, 'i'), h('span', {}, 'Materialaufschlag bei Seide, Leinen, Cashmere-, Merino-, Alpakawolle und Daunen je nach prozentualem Anteil, z. B. bei 50 % Wolle nur der halbe Aufschlag.')),
    h('div', { class: 'ordner-materialien' }, zeilen),
    summe,
    h('div', { class: 'aktionen' },
      h('button', { type: 'button', class: 'knopf knopf-haupt knopf-mit-pfeil', onclick: () => { s.materialGesetzt = true; gehe('ergebnis'); } },
        h('span', { class: 'knopf-mit-pfeil-text' }, 'Weiter zum Preis'), pfeilFeld()))];
}

// Pfeil als abgesetztes Feld am rechten Rand (Carsten 29.11.2026, Variante D).
function pfeilFeld(tag = 'span') {
  const feld = h(tag, tag === 'span' ? { class: 'pfeil-feld', 'aria-hidden': 'true' } : { class: 'pfeil-feld' });
  feld.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
  return feld;
}

// ---------- Ergebnis ----------
function renderErgebnis(schritt) {
  const r = berechneOrdnerPreis(daten, s);
  const preisText = spanne(r.von, r.bis, r.ab);
  u.haptik('ergebnis');
  const key = `${s.teil.id}|${s.marke?.id}`;
  // Carsten 29.11.2026: Schöner Fund mit Konfetti, wenn der Preis am Ende mindestens 100 € beträgt (bei Spannen der obere Wert).
  const endpreis = r.bis ?? r.von ?? 0;
  if (s.gefeiert !== key && endpreis >= 100) {
    s.gefeiert = key;
    u.feiereFund('premium', s.marke?.name);
  }
  u.sprich(`${ansage(preisText)}. ${r.hinweise.join(' ')}`);
  // Für „Zuletzt“ und „Häufig“ merken, einmal je Kleidungsstück und Marke.
  if (s.gemerkt !== key) { s.gemerkt = key; merkeNutzung(s.teil.id, s.marke?.id); }
  return [kopf(schritt, () => gehe('material')),
    h('div', { class: 'ergebnis' }, kwZeile(), mitKW(preisKarte(r, true)), rechenweg(r)),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt knopf-mit-pfeil', onclick: naechstesTeil }, h('span', { class: 'knopf-mit-pfeil-text' }, h('span', { class: 'knopf-zeile' }, 'Fertig 🎉'), ' ', h('span', { class: 'knopf-zeile' }, 'Nächstes Kleidungsstück')), pfeilFeld()))];
}

// Kalenderwoche für das Etikett (Carsten 29.11.2026): ISO-KW, am Freitag und Samstag schon die folgende Woche.
export function etikettKW(datum = new Date()) {
  const d = new Date(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()));
  const tag = datum.getDay(); // 0 = Sonntag … 5 = Freitag, 6 = Samstag
  if (tag === 5 || tag === 6) d.setUTCDate(d.getUTCDate() + 7);
  const wt = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - wt); // Donnerstag derselben Woche bestimmt das Jahr
  const jahrStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - jahrStart) / 86400000 + 1) / 7);
}
// Breite Ansicht (Laptop, Desktop): KW steht rechts oben in der Preiskarte statt verloren daneben.
const mitKW = (karte) => { const kw = etikettKW(); karte.prepend(h('span', { class: 'kw-in-karte', 'aria-label': `Kalenderwoche ${kw}` }, `KW ${kw}`)); return karte; };
const kwZeile = () => { const kw = etikettKW(); return h('p', { class: 'kw-hinweis', 'aria-label': `Kalenderwoche ${kw}` }, `KW ${kw}`); };

// Preis zum Vorlesen: nur der Betrag, ohne „Preis“ und ohne „,00“ (also „20 €“, „12,50 €“).
const ansage = (text) => text.replace(/,00(?=\D|$)/g, '').replace('–', 'bis');

// Preis-Karte antippen: der Preis wird einmal vorgelesen. Nur wenn „Vorlesen“ an ist (Carsten), sonst bleibt die Karte wie sie ist.
function vorlesbar(karte, text) {
  if (!vorlesenAn()) return karte;
  const sag = () => { const t = text(); if (t) u.sprich(t); };
  karte.classList.add('preis-vorlesbar');
  karte.setAttribute('tabindex', '0');
  karte.setAttribute('aria-describedby', 'preis-vorlesen-hinweis');
  karte.addEventListener('click', () => { document.activeElement?.blur?.(); sag(); });
  karte.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sag(); } });
  karte.append(h('p', { class: 'preis-vorlesen', id: 'preis-vorlesen-hinweis' }, h('span', { 'aria-hidden': 'true' }, '🔊 '), 'Antippen zum Vorlesen'));
  return karte;
}

// ---------- Neuware / Google Lens ----------
function renderNeuware(schritt, lens) {
  const lesen = (text) => {
    const z = Number(String(text).replace(/[^0-9,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    return Number.isFinite(z) && z > 0 ? Math.round(z * 100) / 100 : null;
  };
  const preis = h('p', { class: 'preis' });
  const weg = h('p', { class: 'neupreis-vorschau' });
  const aktualisiere = () => {
    if (s.neupreis > 0) {
      const r = neuwarePreis(daten, s.neupreis);
      preis.textContent = euro(r.preis);
      weg.textContent = r.mindest
        ? `${anteilText(daten)} von ${euro(s.neupreis)} wäre weniger als 0,50 €, deshalb gilt der Mindestpreis von 0,50 €`
        : `${anteilText(daten)} von ${euro(s.neupreis)}, auf 0,50 € abgerundet`;
    } else {
      preis.textContent = '–';
      weg.textContent = `Neupreis eintragen. Der Preis ist ${anteilText(daten)} davon.`;
    }
  };
  // Schöner Fund ab 100 € (Carsten 29.11.2026): erst wenn das Tippen kurz ruht, damit „3000“ nicht schon bei „300“ feiert.
  let feierUhr = null;
  const feiereSpaeter = (sofort) => {
    clearTimeout(feierUhr);
    feierUhr = setTimeout(() => {
      if (!(s.neupreis > 0) || !feld.isConnected) return;
      const key = `neu|${s.neupreis}`;
      if (s.gefeiert !== key && neuwarePreis(daten, s.neupreis).preis >= 100) { s.gefeiert = key; u.feiereFund('premium', null); }
    }, sofort ? 0 : 1200);
  };
  const feld = h('input', {
    type: 'text', inputmode: 'decimal', class: 'neupreis-feld', id: 'ordner-neupreis', autocomplete: 'off', size: 6, placeholder: '0,00',
    value: s.neupreis ? String(s.neupreis).replace('.', ',') : '',
    oninput: (e) => { s.neupreis = lesen(e.target.value); aktualisiere(); feiereSpaeter(); },
    onblur: () => feiereSpaeter(true),
  });
  const leeren = h('button', { type: 'button', class: 'feld-leeren', 'aria-label': 'Neupreis löschen', onclick: () => { feld.value = ''; s.neupreis = null; aktualisiere(); feld.focus(); } }, '✕');
  aktualisiere();
  if (!lens) setTimeout(() => feld.focus({ preventScroll: true }));
  return [kopf(schritt, naechstesTeil),
    lens && [h('ol', { class: 'lens-schritte' },
      h('li', {}, 'Google Lens öffnen und das Kleidungsstück fotografieren, am besten mit Etikett.'),
      h('li', {}, 'Bei den Treffern unter „Shopping“ ein passendes, neues Kleidungsstück suchen.'),
      h('li', {}, 'Den Neupreis hier eintragen.')),
    h('div', { class: 'aktionen aktionen-links' }, u.lensKnopf()), u.lensHilfe()],
    h('form', { class: 'neupreis-form', onsubmit: (e) => { e.preventDefault(); feld.blur(); } },
      h('label', { class: 'neupreis-label', for: 'ordner-neupreis' }, 'Neupreis in Euro'),
      h('div', { class: 'neupreis-zeile' }, h('div', { class: 'feld-mit-x' }, feld, leeren), h('span', { class: 'neupreis-euro', 'aria-hidden': 'true' }, '€')),
      kwZeile(),
      vorlesbar(mitKW(h('div', { class: 'preis-karte neupreis-karte', role: 'status', 'aria-live': 'polite' }, h('p', { class: 'preis-label' }, 'Preis'), preis, weg)),
        () => (s.neupreis > 0 ? ansage(euro(neuwarePreis(daten, s.neupreis).preis)) : 'Bitte zuerst den Neupreis eintragen.'))),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt knopf-mit-pfeil', onclick: naechstesTeil }, h('span', { class: 'knopf-mit-pfeil-text' }, h('span', { class: 'knopf-zeile' }, 'Fertig 🎉'), ' ', h('span', { class: 'knopf-zeile' }, 'Nächstes Kleidungsstück')), pfeilFeld()))];
}

export const ordnerDaten = () => daten;
