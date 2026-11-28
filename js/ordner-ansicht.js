// Reiter „Bewährte Methode“: Preisfindung wie im Ordner (feste Euro-Beträge).
// Eigener Zustand und eigene Daten (data/ordner/<filiale>.json), die neue Methode bleibt unberührt.
import { h, leere } from './dom.js';
import { berechneOrdnerPreis, neuwarePreis, spanne, sucheOrdner } from './ordner.js';
import { buchstabe } from './pricing.js';
import { oberkategorienAn, vorlesenAn } from './ansicht.js';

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
  u.render();
  window.scrollTo({ top: 0 });
});

// Als App auf dem Home-Bildschirm (und in der Vorschau) gibt es kein Wischen des Browsers:
// dort selbst erkennen, ob vom linken Rand nach rechts gewischt wird.
const eigenesWischen = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || window.self !== window.top;
let wisch = null;
const buehne = () => document.querySelector('.ordner .buehne');
const wischEnde = () => { const b = buehne(); if (b) { b.style.transform = ''; b.style.transition = ''; } wisch = null; };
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
    if (b && dx > 0 && !document.documentElement.classList.contains('ruhig')) { b.style.transition = 'none'; b.style.transform = `translateX(${Math.min(dx, 160) * 0.6}px)`; }
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!wisch) return;
    const weit = wisch.dx > 70;
    wischEnde();
    if (weit) history.back();
  });
  document.addEventListener('touchcancel', () => wischEnde());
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

function gehe(id) {
  s.schritt = id;
  if (id === 'marke') { markenSuche = ''; }
  merke();
  u.render();
  window.scrollTo({ top: 0 });
  document.querySelector('.buehne')?.scrollTo?.({ top: 0 });
  // Vorlesen: die Frage des neuen Schritts (der Preis wird beim Anzeigen selbst vorgelesen).
  if (id !== 'ergebnis') { const f = schritte().find((x) => x.id === id); if (f) u.sprich(f.titel); }
}

function naechstesTeil() {
  setzeOrdnerZurueck();
  merke();
  u.render();
  window.scrollTo({ top: 0 });
}

export function renderOrdner(umgebung) {
  u = umgebung;
  if (fehler) return h('div', { class: 'fehler' }, h('h2', {}, 'Die Ordner-Preisliste konnte nicht geladen werden.'), h('p', {}, fehler));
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
  return h('div', { class: 'ablauf ordner' },
    renderUebersicht(liste, index),
    h('section', { class: 'buehne', 'aria-live': 'polite' }, inhalt));
}

function renderUebersicht(liste, index) {
  return h('nav', { class: 'uebersicht', 'aria-label': 'Ihre Auswahl' },
    h('ol', {}, liste.map((x, i) => {
      const erreichbar = i <= index || x.fertig || liste.slice(0, i).every((y) => y.fertig);
      return h('li', { class: `schritt-chip${i === index ? ' aktiv' : ''}${x.fertig ? ' fertig' : ''}` },
        h('button', { type: 'button', disabled: !erreichbar || i === index, onclick: () => gehe(x.id), 'aria-current': i === index ? 'step' : null },
          h('span', { class: 'nr' }, x.fertig ? '✓' : i + 1),
          h('span', { class: 'chip-text' }, h('span', { class: 'chip-label' }, x.kurz), x.fertig && x.wert && h('span', { class: 'chip-wert' }, x.wert))));
    })),
    (index > 0 || s.schritt === 'neuware' || s.schritt === 'lens') && h('button', { type: 'button', class: 'knopf knopf-leise neu-knopf', onclick: naechstesTeil }, 'Von vorn'));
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
    u.sprich(`Teile mit ${b}`);
  };
  const zeichne = () => {
    if (teilSuche) {
      const treffer = sucheOrdner(daten.teile, teilSuche);
      leere(ergebnis,
        h('h3', { class: 'zwischentitel' }, `Treffer für „${teilSuche}“`, treffer.length > 0 && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
        treffer.length
          ? h('div', { class: 'kacheln kacheln-kompakt' }, treffer.slice(0, 60).map((t) => {
            const k = tile(t);
            if (t.bereich !== 'teile') k.querySelector('.kachel-unter').textContent += ` · ${daten.bereiche.find((b) => b.id === t.bereich)?.name}`;
            return k;
          }))
          : h('p', { class: 'erklaerung' }, 'Nichts gefunden. Bei besonderen Teilen den Preis bitte nach fachkundiger Beurteilung festlegen.'));
      return;
    }
    const oberliste = bereich === 'teile' && mitOber ? (daten.oberkategorien ?? []) : [];
    const zurUebersicht = () => h('button', { type: 'button', class: 'knopf knopf-leise ober-zurueck', onclick: () => waehleOber(null) }, '‹ Alle Kategorien');
    if (oberliste.length && !ober) {
      // Stufe 1: Oberkategorien. Ein Kleidungsstück darf in mehreren stecken.
      leere(ergebnis,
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
      sortiert.map(([b, liste]) => h('section', { class: b ? 'ordner-gruppe' : null, 'aria-label': b ? `Teile mit ${b}` : null },
        b && h('h3', { class: 'ordner-buchstabe', id: `teile-${b}` }, b),
        h('div', { class: 'kacheln kacheln-kompakt' }, liste.map(tile)))));
    requestAnimationFrame(klebeOben);
  };
  const waehleOber = (id) => {
    ober = id;
    merke();
    // Vorlesen: sagen, wo man jetzt ist.
    u.sprich(id === 'alle' ? 'Alle Kleidungsstücke von A bis Z' : id ? (daten.oberkategorien ?? []).find((o) => o.id === id)?.name?.replace('&', 'und') : 'Alle Kategorien');
    u.render();
    // Nach dem Wechsel die Liste oben zeigen, nicht irgendwo mitten drin.
    requestAnimationFrame(() => document.querySelector('.ordner-teile')?.scrollIntoView({ block: 'start' }));
  };
  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Kategorie suchen, z. B. Bluse', value: teilSuche, 'aria-label': 'Kategorie suchen',
    autocomplete: 'off', enterkeyhint: 'search',
    oninput: (e) => { teilSuche = e.target.value; zeichne(); },
  });
  const reiter = h('div', { class: 'segmente ordner-bereiche', role: 'group', 'aria-label': 'Liste' },
    daten.bereiche.map((b) => h('button', {
      type: 'button', class: `segment-knopf${bereich === b.id ? ' aktiv' : ''}`, 'aria-pressed': String(bereich === b.id),
      onclick: () => { bereich = b.id; teilSuche = ''; ober = null; merke(); u.sprich(b.name.replace('A–Z', 'A bis Z')); u.render(); },
    }, bereichsName(b.name))));
  zeichne();
  return [kopf(schritt),
    h('div', { class: 'kacheln kacheln-schnell ordner-schnell' },
      u.kachel({ titel: 'Neuware mit Etikett', unter: '1/3 vom Neupreis', icon: '🏷️', klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('neuware'); } }),
      u.kachel({ titel: 'Teil unbekannt', unter: 'mit Google Lens', icon: '📷', klasse: 'kachel-neutral', onclick: () => { s.neupreis = null; gehe('lens'); } })),
    // Reihenfolge: Liste wählen, A–Z, dann die Suche direkt über den Kleidungsstücken.
    reiter,
    bereich === 'vintage' && h('p', { class: 'hinweisband', role: 'note' }, daten.hinweise?.vintage),
    buchstaben.length > 1 && (bereich !== 'teile' || ober === 'alle' || !mitOber || !daten.oberkategorien?.length) && h('div', { class: 'abc abc-sprung', role: 'group', 'aria-label': 'Zu Anfangsbuchstabe springen' },
      buchstaben.map((b) => h('button', { type: 'button', class: 'abc-knopf', 'aria-label': `Zu Teilen mit ${b}`, onclick: () => springe(b) }, b))),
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
      const treffer = sucheOrdner(daten.marken, markenSuche).slice(0, 40);
      leere(ergebnisse,
        h('h3', { class: 'zwischentitel' }, `Treffer für „${markenSuche}“`, treffer.length > 0 && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
        treffer.length
          ? h('div', { class: 'kacheln kacheln-kompakt' }, treffer.map(kachelFuer))
          : h('p', { class: 'erklaerung' }, 'Diese Marke steht nicht im Ordner. Dann „Ohne Marke“ nehmen oder mit Google Lens den Neupreis prüfen.'),
        h('div', { class: 'marken-schnell marken-schnell-unten' }, schnell()));
      return;
    }
    leere(ergebnisse,
      h('p', { class: 'erklaerung' }, 'Marke suchen, Buchstaben antippen oder durchscrollen. „A“ heißt Absprache: Preis mit Google Lens prüfen.'),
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
      const t = sucheOrdner(daten.marken, markenSuche);
      if (t.length === 1) waehle(t[0]);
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
        markiere(a);
        zeigeSumme();
      },
    });
    markiere(s.materialien[m.id] ?? 0);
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
    h('p', { class: 'erklaerung' }, 'Nur bei Seide, Cashmere, Leinen, Alpaka, Merino oder Daunen. Steht weniger als 100 % auf dem Etikett, zählt der Aufschlag anteilig.'),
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
  return [kopf(schritt, () => gehe('material')),
    h('div', { class: 'ergebnis' },
      vorlesbar(h('div', { class: 'preis-karte', role: 'status' },
        h('p', { class: 'preis-label' }, `${s.teil.name} · ${s.marke ? s.marke.name : 'ohne Marke'}`),
        h('p', { class: `preis${r.bis != null || r.ab ? ' preis-spanne' : ''}` }, preisText)), () => ansage(preisText)),
      h('div', { class: 'rechenweg' },
        h('h3', {}, 'So kommt der Preis zustande'),
        h('dl', {}, r.posten.map((p) => [h('dt', {}, p.label), h('dd', {}, p.wert)])),
        r.hinweise.map((t) => h('p', { class: 'warnung' }, t)),
        s.marke?.absprache && h('div', { class: 'aktionen aktionen-links' }, u.lensKnopf()),
        s.marke?.absprache && u.lensHilfe())),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: naechstesTeil }, 'Nächstes Kleidungsstück'))];
}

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
      h('li', {}, 'Google Lens öffnen und das Teil fotografieren, am besten mit Etikett.'),
      h('li', {}, 'Bei den Treffern unter „Shopping“ ein passendes, neues Teil suchen.'),
      h('li', {}, 'Den Neupreis hier eintragen.')),
    h('div', { class: 'aktionen aktionen-links' }, u.lensKnopf()), u.lensHilfe()],
    h('form', { class: 'neupreis-form', onsubmit: (e) => { e.preventDefault(); feld.blur(); } },
      h('label', { class: 'neupreis-label', for: 'ordner-neupreis' }, 'Neupreis in Euro'),
      h('div', { class: 'neupreis-zeile' }, h('div', { class: 'feld-mit-x' }, feld, leeren), h('span', { class: 'neupreis-euro', 'aria-hidden': 'true' }, '€')),
      vorlesbar(h('div', { class: 'preis-karte neupreis-karte', role: 'status', 'aria-live': 'polite' }, h('p', { class: 'preis-label' }, 'Preis'), preis, weg),
        () => (s.neupreis > 0 ? ansage(euro(neuwarePreis(daten, s.neupreis).preis)) : 'Bitte zuerst den Neupreis eintragen.'))),
    h('details', { class: 'hilfe ordner-tabelle' },
      h('summary', {}, 'Tabelle aus dem Ordner (Neuware, 1/3 vom Neupreis)'),
      h('table', { class: 'tabelle' }, h('tbody', {}, daten.neuware.map(([np, p]) => h('tr', {}, h('td', {}, euro(np)), h('td', {}, euro(p))))))),
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: naechstesTeil }, 'Nächstes Kleidungsstück'))];
}

export const ordnerDaten = () => daten;
