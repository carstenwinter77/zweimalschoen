// Reiter „Bewährte Methode“: Preisfindung wie im Ordner (feste Euro-Beträge).
// Eigener Zustand und eigene Daten (data/ordner/<filiale>.json), die neue Methode bleibt unberührt.
import { h, leere } from './dom.js';
import { berechneOrdnerPreis, neuwarePreis, spanne } from './ordner.js';
import { einfach, erkenne, finde, haeufig, merkeNutzung, zuletzt } from './suche.js';
import { buchstabe } from './pricing.js';
import { haeufigAn, oberkategorienAn, vorlesenAn } from './ansicht.js';

let daten = null;
let fehler = null;
let u = null; // Helfer aus app.js: kachel, lensKnopf, lensHilfe, haptik, sprich, feiereFund, render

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

export async function ladeOrdner(filialeId) {
  try {
    const res = await fetch(`data/ordner/${filialeId}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status === 404 ? 'Für diese Filiale gibt es noch keine Ordner-Preisliste.' : `Fehler ${res.status}`);
    const neueDaten = await res.json();
    const geaendert = JSON.stringify(neueDaten) !== JSON.stringify(daten);
    daten = neueDaten;
    fehler = null;
    return geaendert;
  } catch (e) {
    if (!daten) fehler = e.message;
    return false;
  }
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
const umbruch = (text) => text.replace(/\//g, '/\u200B');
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
  if (fehler) return h('div', { class: 'fehler' }, h('h2', {}, 'Die Ordner-Preisliste konnte nicht geladen werden.'), h('p', {}, fehler));
  if (!daten) return h('p', { class: 'laden' }, 'Ordner-Preisliste wird geladen …');
  // Startpunkt im Verlauf festhalten, damit „Zurück“ bis hierher führt.
  // Nach dem Neuladen fürs Mikrofon: Auswahl wiederherstellen und gleich zuhören.
  let nachNeuladen = false;
  try { nachNeuladen = sessionStorage.getItem(NEU_LADEN) === '1'; if (nachNeuladen) sessionStorage.removeItem(NEU_LADEN); } catch { /* egal */ }
  if (nachNeuladen && history.state?.ordner) {
    const z = history.state.ordner;
    s = structuredClone(z.s); ober = z.ober; bereich = z.bereich; tiefe = z.tiefe;
    // Nicht selbst starten: Carstens Protokoll zeigt, ohne Tipp bleibt das Mikrofon auch nach dem Neuladen taub.
    setTimeout(() => { if (!document.querySelector('.such-blatt[open]')) oeffneSuche({ bereitNachLaden: true }); }, 250);
  }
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
  return [h('div', { class: `ablauf ordner${mitPreis ? ' mit-preisspalte' : ''}` },
    renderUebersicht(liste.filter((x) => x.id !== 'ergebnis'), index),
    h('section', { class: 'buehne', 'aria-live': 'polite' }, inhalt),
    mitPreis && h('aside', { class: 'preis-spalte', 'aria-label': 'Preis' }, preisSpalteInhalt())),
  mitPreis && h('button', { type: 'button', class: 'preisleiste', hidden: !s.teil, onclick: zeigeRechenwegBlatt, 'aria-label': 'Preis und Rechenweg zeigen' }, preisleisteInhalt()),
  daumenleiste()];
}

// ---------- Preis immer sichtbar ----------
const aktuellerPreis = () => (s.teil ? berechneOrdnerPreis(daten, s) : null);
function preisleisteInhalt() {
  const r = aktuellerPreis();
  if (!r) return [];
  return [h('span', { class: 'preisleiste-text' },
    h('span', { class: 'preisleiste-was' }, s.teil.name),
    h('span', { class: 'preisleiste-marke' }, s.marke ? (s.marke.absprache ? `${s.marke.name} · A = Absprache` : s.marke.name) : s.markeGesetzt ? 'ohne Markenaufschlag' : 'Marke noch offen')),
  h('span', { class: 'preisleiste-preis' }, spanne(r.von, r.bis, r.ab)),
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
  if (leiste) { leere(leiste, preisleisteInhalt()); leiste.hidden = !s.teil; }
  const spalte = document.querySelector('.preis-spalte');
  if (spalte) leere(spalte, preisSpalteInhalt());
  const blatt = document.querySelector('.rechenweg-blatt[open] .blatt-inhalt');
  if (blatt) leere(blatt, preisSpalteInhalt());
}

function preisKarte(r, gross = false) {
  const preisText = spanne(r.von, r.bis, r.ab);
  return vorlesbar(h('div', { class: `preis-karte${gross ? '' : ' preis-karte-klein'}`, role: 'status' },
    h('p', { class: 'preis-label' }, `${s.teil.name} · ${s.marke ? s.marke.name : s.markeGesetzt ? 'ohne Marke' : 'Marke offen'}`),
    h('p', { class: `preis${r.bis != null || r.ab ? ' preis-spanne' : ''}` }, preisText)), () => ansage(preisText));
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
  sprechen: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  neu: '<path d="M12 5v14M5 12h14"/>',
};
const symbol = (name) => {
  const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s2.setAttribute('viewBox', '0 0 24 24'); s2.setAttribute('width', '26'); s2.setAttribute('height', '26'); s2.setAttribute('aria-hidden', 'true');
  s2.setAttribute('fill', 'none'); s2.setAttribute('stroke', 'currentColor'); s2.setAttribute('stroke-width', '2'); s2.setAttribute('stroke-linecap', 'round'); s2.setAttribute('stroke-linejoin', 'round');
  s2.innerHTML = SYMBOL[name];
  return s2;
};
function daumenleiste() {
  const knopf = (name, text, onclick, aus = false) => h('button', { type: 'button', class: `daumen-knopf daumen-${name}`, onclick, disabled: aus }, symbol(name), h('span', {}, text));
  const anfang = !(tiefe > 0);
  const nichtsGewaehlt = !s.teil && !s.markeGesetzt && s.schritt === 'teil' && !ober && bereich === 'teile';
  return h('nav', { class: 'daumenleiste', 'aria-label': 'Bedienung' },
    knopf('zurueck', 'Zurück', () => history.back(), anfang),
    knopf('suchen', 'Suchen', () => oeffneSuche()),
    knopf('sprechen', 'Sprechen', () => oeffneSuche({ sprechen: true })),
    knopf('neu', 'Nächstes', naechstesTeil, nichtsGewaehlt));
}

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

// ---------- Eine Suche für alles, auch per Sprache ----------
// Chrome, Firefox und Edge auf dem iPhone bieten die Spracherkennung zwar an, sie funktioniert dort aber nicht
// und fragt bei jedem Versuch neu nach dem Mikrofon. Dort gar nicht erst starten, sondern zur Tastatur leiten.
const iosFremdbrowser = /(CriOS|FxiOS|EdgiOS|OPiOS|GSA)\//.test(navigator.userAgent);
const Erkenner = iosFremdbrowser ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);
export const spracheMoeglich = () => !!Erkenner;
// Spracherkennung: pro Tipp eine frische, die alte vorher abbrechen. Eine wiederverwendete bleibt auf dem iPhone
// nach dem ersten Mal manchmal stumm.
let erkennerInstanz = null;
let erkennerNr = 0;
let letztesEnde = 0; // Zeitpunkt, an dem die letzte Erkennung beendet wurde
// Carstens Protokoll (29.11.2026, iOS 18.7): Auf dem iPhone hört nur die ERSTE Spracherkennung nach dem Laden der
// Seite wirklich zu. Jede weitere meldet sofort „start“ und „audiostart“, bekommt aber nie Ton. Deshalb lädt die App
// vor jedem weiteren Zuhören die Seite neu, behält dabei die Auswahl und hört danach sofort zu.
const iPhoneSafari = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let sitzungen = 0; // Erkennungen, die auf dieser Seite schon gestartet sind
const NEU_LADEN = 'zms:sprechen-nach-neuladen';
let zuhoerenNachLaden = false; // true nur für das automatische Zuhören direkt nach dem Neuladen (keine Schleife)
function frischLadenUndZuhoeren() {
  protokoll('Seite wird für frisches Mikrofon neu geladen');
  try { history.replaceState({ ordner: zustand() }, ''); sessionStorage.setItem(NEU_LADEN, '1'); } catch { /* egal */ }
  location.reload();
}
// Fehlerprotokoll für „Sprechen“ (Carsten 29.11.2026): jeder Schritt mit Zeit, damit wir das iPhone-Verhalten sehen.
const PROTOKOLL = (() => { try { return JSON.parse(sessionStorage.getItem('zms:sprech-protokoll') ?? '[]'); } catch { return []; } })();
const seitStart = Date.now();
let protokollAnzeige = null;
function protokoll(text) {
  PROTOKOLL.push(`${((Date.now() - seitStart) / 1000).toFixed(1).padStart(6)} s  ${text}`);
  if (PROTOKOLL.length > 300) PROTOKOLL.shift();
  try { sessionStorage.setItem('zms:sprech-protokoll', JSON.stringify(PROTOKOLL)); } catch { /* egal */ }
  if (protokollAnzeige) { protokollAnzeige.textContent = PROTOKOLL.slice(-14).join('\n'); protokollAnzeige.scrollTop = protokollAnzeige.scrollHeight; }
}
function erkenner(neu = false) {
  // Die alte bricht hoere() vorher ab (aufhoeren). Hier nichts abbrechen, das träfe sonst die neue.
  if (!erkennerInstanz || neu) { erkennerInstanz = new Erkenner(); erkennerInstanz.nr = ++erkennerNr; }
  const r = erkennerInstanz;
  r.lang = 'de-DE'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
  return r;
}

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
  document.querySelector('.such-blatt')?.close();
  u.sprich([teil?.name, marke?.name].filter(Boolean).join(', '));
  gehe(!s.teil ? 'teil' : !s.markeGesetzt ? 'marke' : s.materialGesetzt ? 'ergebnis' : 'material');
}

function oeffneSuche({ sprechen = false, bereitNachLaden = false } = {}) {
  const d = blatt('such-blatt', 'Suchen');
  const status = h('p', { class: 'such-status', 'aria-live': 'polite' });
  const ergebnis = h('div', { class: 'such-ergebnis' });
  let alternativen = [];
  const feld = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'z. B. Esprit Bluse', 'aria-label': 'Kleidungsstück oder Marke suchen',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'search',
    oninput: () => { alternativen = []; zeichne(); },
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ergebnis.querySelector('.such-erkannt button, .kachel')?.click(); } },
  });
  const mikro = h('button', { type: 'button', class: 'mikro-knopf', 'aria-label': 'Sprechen', onclick: (e) => { e.currentTarget.classList.remove('mikro-bereit'); hoere(); } }, symbol('sprechen'));
  const preisVon = (teil, marke) => { const r = berechneOrdnerPreis(daten, { teil, marke, materialien: {} }); return spanne(r.von, r.bis, r.ab); };

  // Ist eine Marke erkannt („Jack Wolfskin …“), nimmt jedes angetippte Kleidungsstück sie mit.
  const kachelTeil = (t, mit = null) => u.kachel({ titel: umbruch(t.name), icon: `icons/ordner/${t.id}.svg`,
    unter: mit?.marke ? preisVon(t, mit.marke) : spanne(t.von, t.bis, t.ab), klasse: 'kachel-ordner',
    onclick: () => uebernimm(mit && (mit.marke || mit.fremdeMarke) ? { teil: t, marke: mit.marke, fremdeMarke: mit.fremdeMarke } : { teil: t }) });
  const kachelMarke = (m) => u.kachel({ titel: umbruch(m.name), unter: m.absprache ? 'A = Absprache' : `Aufschlag ${markenBadge(m)}`, klasse: m.absprache ? 'kachel-absprache' : '', onclick: () => uebernimm({ marke: m }) });

  function zeichne() {
    const text = feld.value.trim();
    if (!text) {
      const z = zuletzt(daten, 4);
      const ht = haeufigAn() ? haeufig(daten.teile, 'teile', 6) : [];
      const hm = haeufigAn() ? haeufig(daten.marken, 'marken', 6) : [];
      leere(ergebnis,
        !z.length && !ht.length && h('p', { class: 'erklaerung' }, 'Tippen oder sprechen, zum Beispiel „Esprit Bluse“ oder „Jack Wolfskin Winterjacke“. Tippfehler und ungefähre Namen erkennt die Suche auch.'),
        z.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Zuletzt'),
          h('div', { class: 'such-zuletzt' }, z.map((x) => h('button', { type: 'button', class: 'such-zeile', onclick: () => uebernimm({ teil: x.teil, marke: x.marke, fremdeMarke: !x.marke }) },
            h('span', {}, x.teil.name, h('small', {}, x.marke ? x.marke.name : 'ohne Marke')), h('strong', {}, preisVon(x.teil, x.marke)))))],
        ht.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufige Kleidungsstücke'), h('div', { class: 'kacheln kacheln-kompakt' }, ht.map(kachelTeil))],
        hm.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufige Marken'), h('div', { class: 'kacheln kacheln-kompakt' }, hm.map(kachelMarke))]);
      return;
    }
    const texte = [text, ...alternativen.filter((a) => a !== text)];
    // Bester Vorschlag über alle Hör-Varianten: Marke und Kleidungsstück zugleich.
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
      !erkannt && !teile.length && !marken.length && h('p', { class: 'erklaerung' }, `Zu „${text}“ passt nichts. Anders sagen oder tippen, oder über die Liste wählen. Marken, die nicht im Ordner stehen, haben keinen Aufschlag.`));
  }

  // Spracheingabe: Das Gerät wandelt Sprache in Text (wie die Diktierfunktion der Tastatur).
  // Die App vergleicht dann alle Hör-Varianten fehlertolerant mit Ordner, Marken und Klang.
  // Nach dem Ergebnis sofort beenden und freigeben, bei Hängern nach 10 Sekunden hart zurücksetzen.
  let hoerer = null;
  let hoertWirklich = false;
  let wachhund = 0;
  const aufhoeren = () => {
    clearTimeout(wachhund);
    const alt = hoerer; hoerer = null; hoertWirklich = false; d.classList.remove('hoert');
    if (alt) letztesEnde = Date.now();
    // Gibt das Mikrofon sicher frei, damit der nächste Tipp sauber startet.
    // Sofort abbrechen, nie erst nach dem nächsten Start: sonst würgt das alte Abbrechen die neue Erkennung ab.
    // Auch eine schon beendete Erkennung noch einmal abbrechen: Auf dem iPhone bleibt nach einem normalen Ende
    // sonst etwas hängen, und der nächste Start hört nichts (im Video von Carsten: jeder zweite Versuch stumm).
    if (alt) { protokoll(`#${alt.nr} abort() beim Aufräumen`); try { alt.abort(); } catch (e) { protokoll(`#${alt.nr} abort-Fehler ${e?.name}`); } }
  };
  // automatisch: zweiter Versuch ohne Tipp. Auf dem iPhone bleibt der erste Start nach dem Laden oft taub.
  function hoere(automatisch = false) {
    const nachLaden = zuhoerenNachLaden; zuhoerenNachLaden = false;
    // Hört sie gerade wirklich zu, heißt ein Tipp „fertig“. Hängt sie nur, neu starten.
    protokoll(automatisch ? '— automatischer Neustart —' : `— Tipp auf Mikrofon — ${navigator.userAgent.match(/OS [\d_]+/)?.[0] ?? ''}, Vorlesen ${vorlesenAn() ? 'an' : 'aus'}, Ansage läuft ${window.speechSynthesis?.speaking ? 'ja' : 'nein'}, seit letztem Ende ${letztesEnde ? ((Date.now() - letztesEnde) / 1000).toFixed(1) + ' s' : '–'}`);
    if (hoerer && hoertWirklich) { hoerer.vonHand = true; protokoll(`#${hoerer.nr} stop() (Tipp = fertig)`); try { hoerer.stop(); } catch { /* egal */ } return; }
    if (hoerer) { protokoll(`#${hoerer.nr} hing noch, wird ersetzt`); aufhoeren(); }
    const tastatur = 'Sprich stattdessen über die Tastatur: Das Suchfeld ist offen, tippe unten auf der Tastatur auf das Mikrofon 🎤.';
    // In einer eingebetteten Vorschau (z. B. der Claude-App) gibt der Browser das Mikrofon nicht frei.
    let eingebettet = false; try { eingebettet = window.top !== window; } catch { eingebettet = true; }
    if (!Erkenner || eingebettet) {
      status.textContent = eingebettet
        ? `In dieser Vorschau ist das Mikrofon gesperrt. ${tastatur} Über die richtige Web-Adresse geöffnet klappt „Sprechen“ direkt.`
        : iosFremdbrowser
          ? `In diesem Browser kann die App auf dem iPhone nicht selbst zuhören. ${tastatur} Oder den Preisfinder in Safari öffnen, dort klappt „Sprechen“ direkt.`
          : tastatur;
      feld.focus();
      return;
    }
    if (iPhoneSafari && sitzungen > 0) {
      status.textContent = 'Mikrofon wird vorbereitet …';
      d.classList.add('hoert');
      frischLadenUndZuhoeren();
      return;
    }
    // Neuer Versuch: altes Ergebnis leeren, damit man sieht, ob etwas Neues ankommt.
    if (!automatisch) { feld.value = ''; alternativen = []; zeichne(); }
    let r = erkenner(true);
    hoerer = r;
    d.classList.add('hoert');
    status.textContent = 'Ich höre zu … zum Beispiel „Esprit Bluse“';
    let gestartet = false;
    let fertig = false;
    let bekam = false;   // überhaupt etwas gehört (auch Zwischenstände)
    let schwer = false;  // Fehler, bei dem ein neuer Versuch nichts bringt
    // Einmal von selbst neu starten, wenn der erste Versuch nichts liefert.
    const nochmal = () => {
      if (automatisch || schwer) return false;
      if (iPhoneSafari) { if (nachLaden) return false; aufhoeren(); status.textContent = 'Mikrofon wird vorbereitet …'; frischLadenUndZuhoeren(); return true; }
      aufhoeren();
      status.textContent = 'Einen Moment … jetzt bitte sprechen, zum Beispiel „Esprit Bluse“';
      setTimeout(() => hoere(true), 300);
      return true;
    };
    if (automatisch) d.classList.add('hoert');
    r.onstart = () => {
      gestartet = true;
      // Taub erkennen: Eine echte Erkennung braucht auf dem iPhone spürbar Zeit zum Starten (im Protokoll 0,7 s).
      // Meldet sie sich sofort, kommt kein Ton an. Dann gleich frisch laden statt 6 Sekunden zu warten.
      const dauer = Date.now() - (r.gestartetUm ?? Date.now());
      if (iPhoneSafari && dauer < 150 && hoerer === r) {
        let taub = 0; try { taub = Number(sessionStorage.getItem('zms:taub') ?? 0) + 1; sessionStorage.setItem('zms:taub', String(taub)); } catch { /* egal */ }
        protokoll(`#${r.nr} Start nach ${dauer} ms = taub (${taub}. Mal)`);
        aufhoeren();
        if (taub <= 2) { status.textContent = 'Mikrofon wird vorbereitet …'; frischLadenUndZuhoeren(); }
        else { status.textContent = `Das Mikrofon des iPhones reagiert gerade nicht. ${tastatur}`; feld.focus(); try { sessionStorage.removeItem('zms:taub'); } catch { /* egal */ } }
      }
    };
    r.onaudiostart = () => { gestartet = true; if (hoerer === r) hoertWirklich = true; status.textContent = 'Ich höre zu … jetzt sprechen, zum Beispiel „Esprit Bluse“'; };
    r.onresult = (e) => {
      if (hoerer !== r) return;
      bekam = true;
      try { sessionStorage.removeItem('zms:taub'); } catch { /* egal */ }
      const res = e.results[e.results.length - 1];
      feld.value = res[0].transcript;
      if (res.isFinal) {
        alternativen = Array.from({ length: res.length }, (_, i) => res[i].transcript);
        status.textContent = `Verstanden: „${res[0].transcript}“`;
        fertig = true;
        // Ergebnis ist da: hart beenden statt stop(), damit der nächste Start sauber beginnt.
        protokoll(`#${r.nr} abort() nach Ergebnis`);
        try { r.abort(); } catch { /* egal */ }
        // Falls Safari danach kein Ende meldet, selbst abschließen.
        setTimeout(() => { if (hoerer === r) r.onend?.(); }, 800);
      }
      zeichne();
    };
    r.onerror = (e) => {
      if (hoerer !== r) return;
      if (e.error !== 'no-speech' && e.error !== 'aborted') schwer = true;
      if (!schwer && !bekam && !automatisch) return; // onend startet gleich neu
      status.textContent = e.error === 'service-not-allowed'
        ? `Die Spracherkennung des iPhones ist aus. Sie braucht die Diktierfunktion (Einstellungen › Allgemein › Tastatur) und Siri (Einstellungen › Siri). ${tastatur}`
        : e.error === 'not-allowed'
          ? `Das Mikrofon ist für diese Seite nicht erlaubt. In Safari links in der Adresszeile auf das Symbol tippen, dann „Website-Einstellungen“ › Mikrofon › Erlauben. ${tastatur}`
          : e.error === 'language-not-supported'
            ? `Deutsch ist für die Spracherkennung auf diesem Gerät nicht eingerichtet. Unter Einstellungen › Allgemein › Tastatur › „Diktiersprachen“ Deutsch einschalten. ${tastatur}`
          : e.error === 'network'
            ? `Für die Spracherkennung braucht das iPhone Internet. Bitte die Verbindung prüfen. ${tastatur}`
          : e.error === 'audio-capture'
            ? `Das Mikrofon ist gerade belegt, zum Beispiel durch ein Telefonat oder eine andere App. ${tastatur}`
          : e.error === 'no-speech' ? 'Nichts gehört. Noch einmal auf das Mikrofon tippen und deutlich sprechen.'
            : e.error === 'aborted' ? status.textContent
              : `Das hat nicht geklappt (${e.error}). Noch einmal auf das Mikrofon tippen. ${tastatur}`;
      if (e.error !== 'no-speech' && e.error !== 'aborted') feld.focus();
    };
    r.onend = () => {
      r.zuEnde = true;
      if (hoerer !== r) return;
      if (!bekam && !r.vonHand && nochmal()) return;
      aufhoeren();
      if (!feld.value && status.textContent.startsWith('Ich höre')) status.textContent = 'Nichts verstanden. Noch einmal auf das Mikrofon tippen und deutlich sprechen.';
      if (feld.value) { alternativen = alternativen.length ? alternativen : [feld.value]; zeichne(); }
      const erkannt = feld.value && erkenne(daten, feld.value);
      // Erst kurz warten, damit das iPhone das Mikrofon freigibt, bevor es spricht.
      const ansage = erkannt?.mehrdeutig ? `${erkannt.marke ? `${erkannt.marke.name}. ` : ''}Welches Kleidungsstück genau?`
        : erkannt?.teil ? `${erkannt.teil.name}${erkannt.marke ? `, ${erkannt.marke.name}` : ''}?` : '';
      if (ansage) setTimeout(() => u.sprich(ansage), 300);
    };
    // Taub-Erkennung: 6 Sekunden nach dem Start noch kein einziges Wort, dann einmal frisch neu starten.
    setTimeout(() => {
      if (hoerer !== r || bekam || automatisch) return;
      protokoll(`#${r.nr} 6 s ohne Wort → abort() und Neustart`);
      try { r.abort(); } catch { /* egal */ }
      nochmal();
    }, 6000);
    // Wachhund: Safari meldet manchmal kein Ende. Dann hart zurücksetzen, damit der nächste Tipp wieder startet.
    wachhund = setTimeout(() => {
      if (hoerer !== r) return;
      protokoll(`#${r.nr} Wachhund 10 s → abort()`);
      try { r.abort(); } catch { /* egal */ }
      aufhoeren();
      if (!fertig) {
        status.textContent = gestartet ? 'Nichts verstanden. Noch einmal auf das Mikrofon tippen.'
          : `Die Spracherkennung startet hier nicht. Auf dem iPhone müssen Siri (Einstellungen › Siri) und die Diktierfunktion (Einstellungen › Allgemein › Tastatur) eingeschaltet sein. ${tastatur}`;
        if (!gestartet) feld.focus();
      }
    }, 10000);
    // iPhone: Läuft gerade eine Ansage, bekommt die Spracherkennung kein Mikrofon.
    try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch { /* egal */ }
    // Jedes Ereignis der Erkennung ins Protokoll, auch von alten Erkennungen („alt“).
    const mitProtokoll = (x) => {
      for (const name of ['onstart', 'onaudiostart', 'onsoundstart', 'onspeechstart', 'onspeechend', 'onsoundend', 'onaudioend', 'onresult', 'onnomatch', 'onerror', 'onend']) {
        const orig = x[name];
        x[name] = (e) => {
          const alt = hoerer !== x ? ' (alt)' : '';
          if (name === 'onresult') {
            const res = e.results[e.results.length - 1];
            protokoll(`#${x.nr} result${alt} ${res.isFinal ? 'FINAL' : 'zwischen'} „${res[0].transcript}“`);
          } else protokoll(`#${x.nr} ${name.slice(2)}${alt}${e?.error ? ` ${e.error}` : ''}${e?.message ? ` (${e.message})` : ''}`);
          orig?.(e);
        };
      }
    };
    mitProtokoll(r);
    // Versuch: Das iPhone braucht nach einem Ende offenbar etwas Zeit. Frühestens 1,2 s nach dem letzten Ende starten.
    const warte = letztesEnde ? Math.max(0, 1200 - (Date.now() - letztesEnde)) : 0;
    if (warte > 0) {
      protokoll(`#${r.nr} warte ${(warte / 1000).toFixed(1)} s vor dem Start`);
      status.textContent = 'Einen Moment …';
      setTimeout(() => { if (hoerer !== r) return; status.textContent = 'Ich höre zu … zum Beispiel „Esprit Bluse“'; starte(); }, warte);
      return;
    }
    starte();
    function starte() {
    protokoll(`#${r.nr} start()`);
    sitzungen += 1;
    r.gestartetUm = Date.now();
    try { r.start(); } catch (e) {
      sitzungen -= 1;
      protokoll(`#${r.nr} start-Fehler ${e?.name}: ${e?.message ?? ''}`);
      // Läuft die alte Erkennung noch (InvalidStateError), einmal abbrechen und neu starten.
      // Mit einer frischen Erkennung und denselben Rückmeldungen.
      try {
        const neu = erkenner(true);
        for (const k of ['onstart', 'onaudiostart', 'onresult', 'onerror', 'onend']) neu[k] = r[k];
        r = neu; hoerer = neu; mitProtokoll(neu); protokoll(`#${neu.nr} start() (Ersatz)`); neu.start();
      } catch (e2) {
        protokoll(`Ersatz-Start-Fehler ${e2?.name}`);
        aufhoeren();
        status.textContent = `Die Spracherkennung startet hier nicht (${e?.name ?? 'Fehler'}). Bitte die Seite neu laden. ${tastatur}`;
        feld.focus();
      }
    }
    }
  }
  leere(d,
    h('div', { class: 'blatt-kopf' }, h('span', { class: 'blatt-griff', 'aria-hidden': 'true' }), h('h2', {}, 'Suchen'),
      h('button', { type: 'button', class: 'loeschen', 'aria-label': 'Schließen', onclick: () => d.close() }, '✕')),
    h('div', { class: 'such-zeile-oben' }, mitX(feld, () => { alternativen = []; zeichne(); feld.focus(); }), mikro),
    status,
    h('details', { class: 'such-protokoll', open: true },
      h('summary', {}, 'Protokoll für Claude (zum Testen)'),
      protokollAnzeige = h('pre', {}, PROTOKOLL.slice(-14).join('\n')),
      h('button', { type: 'button', class: 'knopf knopf-leise knopf-klein', onclick: async (e) => {
        try { await navigator.clipboard.writeText(PROTOKOLL.join('\n')); e.target.textContent = 'Kopiert'; } catch { e.target.textContent = 'Kopieren ging nicht, bitte Bildschirmfoto'; }
      } }, 'Protokoll kopieren')),
    h('div', { class: 'blatt-inhalt' }, ergebnis));
  d.addEventListener('close', () => { try { hoerer?.abort(); } catch { /* egal */ } aufhoeren(); });
  zeichne();
  d.showModal();
  if (bereitNachLaden) {
    protokoll('Neu geladen, warte auf Tipp');
    status.textContent = 'Bereit: Jetzt auf das Mikrofon tippen und sprechen.';
    mikro.classList.add('mikro-bereit');
  } else if (sprechen) hoere(); else feld.focus();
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
  const teile = daten.teile.filter((t) => t.bereich === bereich);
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
    const oberliste = bereich === 'teile' && mitOber ? (daten.oberkategorien ?? []) : [];
    const zurUebersicht = () => h('button', { type: 'button', class: 'knopf knopf-leise ober-zurueck', onclick: () => waehleOber(null) }, '‹ Alle Kategorien');
    const oft = haeufigAn() && bereich === 'teile' && !ober ? haeufig(daten.teile, 'teile', 6) : [];
    const oftZeile = oft.length > 0 && [h('h3', { class: 'zwischentitel' }, 'Häufig bei dir'), h('div', { class: 'kacheln kacheln-kompakt ordner-haeufig' }, oft.map(tile))];
    if (oberliste.length && !ober) {
      // Stufe 1: Oberkategorien. Ein Kleidungsstück darf in mehreren stecken.
      leere(ergebnis,
        oftZeile,
        oft.length > 0 && h('h3', { class: 'zwischentitel' }, 'Alle Oberkategorien'),
        h('div', { class: 'kacheln ordner-ober' }, [...oberliste].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((o) => u.kachel({
          titel: o.name, icon: `icons/ordner/ober-${o.id}.svg`, onclick: () => waehleOber(o.id) }))),
        h('div', { class: 'kacheln kacheln-schnell ordner-alle' },
          u.kachel({ titel: 'Alle Kleidungsstücke A–Z', icon: '🔤', klasse: 'kachel-neutral', onclick: () => waehleOber('alle') })));
      return;
    }
    const gewaehlt = oberliste.find((o) => o.id === ober);
    if (gewaehlt) {
      // Stufe 2: die Kleidungsstücke dieser Oberkategorie, alphabetisch.
      const liste = gewaehlt.teile.map((id) => daten.teile.find((t) => t.id === id)).filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
      leere(ergebnis,
        zurUebersicht(),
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
        h('div', { class: 'kacheln kacheln-kompakt' }, liste.map(tile)))));
    requestAnimationFrame(klebeOben);
  };
  const waehleOber = (id) => {
    ober = id;
    merke();
    // Vorlesen: sagen, wo man jetzt ist.
    u.sprich(id === 'alle' ? 'Alle Kleidungsstücke von A bis Z' : id ? (daten.oberkategorien ?? []).find((o) => o.id === id)?.name?.replace('&', 'und') : 'Alle Kategorien');
    // Nach dem Wechsel die Liste oben zeigen, nicht irgendwo mitten drin.
    zeige(id ? 'vor' : 'zurueck', () => requestAnimationFrame(() => document.querySelector('.ordner-teile')?.scrollIntoView({ block: 'start' })));
  };
  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Kategorie suchen, z. B. Bluse', value: teilSuche, 'aria-label': 'Kategorie suchen',
    autocomplete: 'off', enterkeyhint: 'search',
    oninput: (e) => { teilSuche = e.target.value; zeichne(); },
  });
  const reiter = h('div', { class: 'segmente ordner-bereiche', role: 'group', 'aria-label': 'Liste' },
    daten.bereiche.map((b) => h('button', {
      type: 'button', class: `segment-knopf${bereich === b.id ? ' aktiv' : ''}`, 'aria-pressed': String(bereich === b.id),
      onclick: () => { bereich = b.id; teilSuche = ''; ober = null; merke(); u.sprich(b.name.replace('A–Z', 'A bis Z')); zeige('vor'); },
    }, bereichsName(b.name))));
  zeichne();
  return [kopf(schritt),
    h('div', { class: 'kacheln kacheln-schnell ordner-schnell' },
      u.kachel({ titel: 'Neuware mit Etikett', unter: '1/3 vom Neupreis', icon: '🏷️', klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('neuware'); } }),
      u.kachel({ titel: 'Unbekanntes Kleidungsstück', unter: 'mit Google Lens', icon: '📷', klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('lens'); } })),
    // Reihenfolge: Liste wählen, A–Z, dann die Suche direkt über den Kleidungsstücken.
    reiter,
    bereich === 'vintage' && h('p', { class: 'hinweisband', role: 'note' }, daten.hinweise?.vintage),
    buchstaben.length > 1 && (bereich !== 'teile' || ober === 'alle' || !mitOber || !daten.oberkategorien?.length) && h('div', { class: 'abc abc-sprung', role: 'group', 'aria-label': 'Zu Anfangsbuchstabe springen' },
      buchstaben.map((b) => h('button', { type: 'button', class: 'abc-knopf', 'aria-label': `Zu Kleidungsstücken mit ${b}`, onclick: () => springe(b) }, b))),
    mitX(suche, () => { teilSuche = ''; zeichne(); suche.focus(); }),
    ergebnis];
}

// ---------- Marke ----------
function renderMarke(schritt) {
  const ergebnisse = h('div', { class: 'marken-ergebnisse' });
  const waehle = (m) => { Object.assign(s, { marke: m, markeGesetzt: true }); u.sprich(m ? m.name : 'Ohne Marke'); gehe(s.materialGesetzt ? 'ergebnis' : 'material'); };
  const schnell = () => h('div', { class: 'kacheln kacheln-schnell' },
    u.kachel({ titel: 'Ohne Marke / unbekannt', unter: 'kein Markenaufschlag', icon: '❔', klasse: 'kachel-neutral',
      aktiv: s.markeGesetzt && !s.marke, onclick: () => waehle(null) }),
    u.kachel({ titel: 'Mit Google Lens suchen', unter: 'Neupreis nachsehen', icon: '📷', klasse: 'kachel-neutral',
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
      leere(ergebnisse,
        h('h3', { class: 'zwischentitel' }, `Treffer für „${markenSuche}“`, treffer.length > 0 && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
        treffer.length
          ? h('div', { class: 'kacheln kacheln-kompakt' }, treffer.map(kachelFuer))
          : h('p', { class: 'erklaerung' }, 'Diese Marke steht nicht im Ordner, auch nicht mit ähnlichem Namen. Dann „Ohne Marke“ nehmen: Sie hat keinen Aufschlag. Bei Zweifel mit Google Lens den Neupreis prüfen.'),
        h('div', { class: 'marken-schnell marken-schnell-unten' }, schnell()));
      return;
    }
    const oft = haeufigAn() ? haeufig(daten.marken, 'marken', 6) : [];
    leere(ergebnisse,
      h('p', { class: 'erklaerung' }, 'Marke suchen, Buchstaben antippen oder durchscrollen. „A“ heißt Absprache: Preis mit Google Lens prüfen.'),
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
      e.target.blur();
    },
  });
  zeichne();
  return [kopf(schritt, () => gehe('teil')), h('div', { class: 'marken-schnell' }, schnell()), leiste, mitX(suche, () => { markenSuche = ''; zeichne(); suche.focus(); }), ergebnisse];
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
        zeigeSumme();
      },
    });
    markiere(s.materialien[m.id] ?? 0);
    regler.style.setProperty('--wert', `${s.materialien[m.id] ?? 0}%`);
    return h('div', { class: 'ordner-material' },
      h('div', { class: 'ordner-material-kopf' }, h('strong', {}, m.name), h('span', { class: 'kachel-unter' }, `+${euro(m.aufschlag)} bei 100 %`), wert),
      regler,
      h('div', { class: 'ordner-schnellanteil' }, knoepfe));
  });
  zeigeSumme();
  const keins = () => { s.materialien = {}; s.materialGesetzt = true; gehe('ergebnis'); };
  return [kopf(schritt, () => gehe('marke')),
    // Der häufigste Fall zuerst: ein Tipp, und es geht direkt zum Preis.
    h('button', { type: 'button', class: 'ordner-kein-material', onclick: keins },
      h('span', { class: 'ordner-kein-material-text' }, h('strong', {}, 'Kein besonderes Material'), h('span', {}, 'Tippen und direkt zum Preis')),
      h('span', { class: 'ordner-kein-material-pfeil', 'aria-hidden': 'true' }, '→')),
    h('p', { class: 'erklaerung' }, 'Materialaufschlag bei Seide, Leinen, Cashmere-, Merino-, Alpakawolle und Daunen. Steht weniger als 100 % auf dem Etikett, wird der Aufschlag je nach prozentualem Anteil berechnet.'),
    h('div', { class: 'ordner-materialien' }, zeilen),
    summe,
    h('div', { class: 'aktionen' },
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => { s.materialGesetzt = true; gehe('ergebnis'); } }, 'Weiter zum Preis'))];
}

// ---------- Ergebnis ----------
function renderErgebnis(schritt) {
  const r = berechneOrdnerPreis(daten, s);
  const preisText = spanne(r.von, r.bis, r.ab);
  u.haptik('ergebnis');
  const key = `${s.teil.id}|${s.marke?.id}`;
  if (s.marke && s.gefeiert !== key && (s.marke.absprache || (s.marke.aufschlag?.von ?? 0) >= 20)) {
    s.gefeiert = key;
    u.feiereFund(s.marke.absprache ? 'luxus' : 'premium', s.marke.name);
  }
  u.sprich(`${ansage(preisText)}. ${r.hinweise.join(' ')}`);
  // Für „Zuletzt“ und „Häufig“ merken, einmal je Kleidungsstück und Marke.
  if (s.gemerkt !== key) { s.gemerkt = key; merkeNutzung(s.teil.id, s.marke?.id); }
  return [kopf(schritt, () => gehe('material')),
    h('div', { class: 'ergebnis' }, kwZeile(), preisKarte(r, true), rechenweg(r)),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: naechstesTeil }, 'Nächstes Kleidungsstück'))];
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
      weg.textContent = r.ausTabelle ? `${euro(s.neupreis)} laut Ordner-Tabelle` : `1/3 von ${euro(s.neupreis)}, auf 0,50 € abgerundet`;
    } else {
      preis.textContent = '–';
      weg.textContent = 'Neupreis eintragen. Der Preis ist 1/3 davon.';
    }
  };
  const feld = h('input', {
    type: 'text', inputmode: 'decimal', class: 'neupreis-feld', id: 'ordner-neupreis', autocomplete: 'off', size: 6, placeholder: '0,00',
    value: s.neupreis ? String(s.neupreis).replace('.', ',') : '',
    oninput: (e) => { s.neupreis = lesen(e.target.value); aktualisiere(); },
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
      vorlesbar(h('div', { class: 'preis-karte neupreis-karte', role: 'status', 'aria-live': 'polite' }, h('p', { class: 'preis-label' }, 'Preis'), preis, weg),
        () => (s.neupreis > 0 ? ansage(euro(neuwarePreis(daten, s.neupreis).preis)) : 'Bitte zuerst den Neupreis eintragen.'))),
    h('details', { class: 'hilfe ordner-tabelle' },
      h('summary', {}, 'Tabelle aus dem Ordner (Neuware, 1/3 vom Neupreis)'),
      h('table', { class: 'tabelle' }, h('tbody', {}, daten.neuware.map(([np, p]) => h('tr', {}, h('td', {}, euro(np)), h('td', {}, euro(p))))))),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: naechstesTeil }, 'Nächstes Kleidungsstück'))];
}

export const ordnerDaten = () => daten;
