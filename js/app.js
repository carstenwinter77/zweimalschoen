import { h, leere } from './dom.js';
import { anteilSumme, berechnePreis, buchstabe, formatAnteil, formatAufschlag, neupreisFaktor, formatEuro, formatFaktor, materialAufschlag, materialienFuer, produkteFuer, sucheMarken } from './pricing.js';
import { haptik, initAnsicht, sprich } from './ansicht.js';
import { aktiveFiliale, ladeDaten, ladeFilialen, raeumeAlteLokaleDatenAuf } from './store.js';
import { zeigeAdmin } from './admin.js';
import { zeigeOrdnerAdmin } from './ordner-admin.js';
import { begruesse, feiereFund } from './freude.js';
import { zeigeEinfuehrung } from './einfuehrung.js';
import { installHinweis } from './installieren.js';
import { beobachteTitel } from './passend.js';
import { ladeOrdner, ordnerDaten, ordnerMittenDrin, renderOrdner, setzeOrdnerZurueck } from './ordner-ansicht.js';

// Zwei Methoden: neue Methode (Prozent-Aufschläge) und bewährte Methode (Ordner, Euro-Aufschläge).
// Carsten 28.11.2026: Die neue Methode ist ausgeblendet, aber nicht gelöscht. Wieder einschalten: NEUE_METHODE_AN = true.
const NEUE_METHODE_AN = false;
const METHODE_KEY = 'zms:methode';
// Ohne neue Methode braucht die App nur data/preisliste.json. Die Dateien der neuen Methode
// (data/filialen.json, data/filialen/…) werden dann gar nicht geladen, damit ihr Fehlen die App nicht lahmlegt.
// Die id bleibt „hildesheim“, damit vorhandene Entwürfe der Preisliste erhalten bleiben.
const ORDNER_GERAET = { id: 'hildesheim', name: 'Zweimalschön' };
let methode = !NEUE_METHODE_AN ? 'ordner'
  : (() => { try { return localStorage.getItem(METHODE_KEY) === 'ordner' ? 'ordner' : 'neu'; } catch { return 'neu'; } })();
function setzeMethode(m) {
  methode = m;
  try { localStorage.setItem(METHODE_KEY, m); } catch { /* egal */ }
  render();
  window.scrollTo({ top: 0 });
}
function methodenReiter() {
  // Nur eine Methode: kein Umschalter.
  if (!NEUE_METHODE_AN) return null;
  const reiter = [['ordner', 'Bewährte Methode'], ['neu', 'Neue Methode']];
  return h('div', { class: 'methoden-reiter', role: 'tablist', 'aria-label': 'Preismethode' }, reiter.map(([id, name]) => h('button', {
    type: 'button', role: 'tab', class: `methode-tab${methode === id ? ' aktiv' : ''}`, 'aria-selected': String(methode === id),
    onclick: () => { if (methode !== id) setzeMethode(id); },
  }, name)));
}

const app = document.getElementById('app');

const ctx = {
  filialen: null,
  filiale: null,
  daten: null,
  wartend: null, // neue Preisliste aus GitHub, die erst beim nächsten Teil übernommen wird
};

// ---------- Zustand des Klick-Ablaufs ----------
let sel = neueAuswahl();
let aktuell = 'kategorie';
let suchtext = '';
let stufenAuswahlOffen = false;
let aktiverBuchstabe = null;

function neueAuswahl() {
  return { kategorie: null, art: null, markeGesetzt: false, marke: null, stufe: null, produktGesetzt: false, produkt: null, materialien: {}, materialGesetzt: false, zustand: null, lens: false, neupreis: null, lensMarke: '', preisschild: false, lensStart: false };
}

const byId = (list, id) => list.find((x) => x.id === id);

function schritte() {
  const d = ctx.daten;
  if (sel.preisschild) {
    // Eigener, kurzer Weg: Neupreis vom Preisschild, davon der Gebrauchtpreis.
    return [
      { id: 'preisschild', titel: 'Wie hoch war der Neupreis?', kurz: 'Neupreis', fertig: sel.neupreis > 0, wert: sel.neupreis > 0 ? formatEuro(sel.neupreis) : null },
    ];
  }
  if (sel.lensStart) {
    // Google Lens direkt von der Startseite: Neupreis suchen, dann Zustand.
    return [
      { id: 'neupreis', titel: 'Neupreis mit Google Lens finden', kurz: 'Neupreis', fertig: sel.neupreis > 0, wert: sel.neupreis > 0 ? formatEuro(sel.neupreis) : null },
    ];
  }
  const liste = [
    { id: 'kategorie', titel: 'Was ist es?', kurz: 'Kategorie', fertig: !!sel.kategorie, wert: byId(d.kategorien, sel.kategorie)?.name },
    { id: 'art', titel: 'Welche Art genau?', kurz: 'Art', fertig: !!sel.art, wert: artObjekt()?.name },
    { id: 'marke', titel: 'Welche Marke?', kurz: 'Marke', fertig: sel.markeGesetzt, wert: markenText() },
  ];
  if (sel.lens) {
    liste.push({ id: 'neupreis', titel: 'Neupreis mit Google Lens finden', kurz: 'Neupreis', fertig: sel.neupreis > 0, wert: sel.neupreis > 0 ? formatEuro(sel.neupreis) : null });
  } else if (sel.markeGesetzt && produkteFuer(d, sel.marke, sel.kategorie).length) {
    liste.push({ id: 'produkt', titel: 'Welches Modell?', kurz: 'Modell', fertig: sel.produktGesetzt, wert: sel.produkt ? byId(d.produkte, sel.produkt)?.name : 'Anderes Modell' });
  }
  if (!sel.lens && !sel.produkt && (!sel.art || materialienFuer(d, sel.kategorie, sel.art).length)) {
    liste.push({ id: 'material', titel: 'Welches Material?', kurz: 'Material', fertig: sel.materialGesetzt, wert: materialText() });
  }
  // Beim Neupreis-Weg steht der Preis schon live auf der Neupreis-Seite.
  if (sel.lens) return liste;
  liste.push({ id: 'zustand', titel: 'Wie ist der Zustand?', kurz: 'Zustand', fertig: !!sel.zustand, wert: byId(d.zustaende, sel.zustand)?.name });
  liste.push({ id: 'ergebnis', titel: 'Preis', kurz: 'Preis', fertig: false });
  return liste;
}

function artObjekt() {
  return byId(byId(ctx.daten.kategorien, sel.kategorie)?.arten ?? [], sel.art);
}

function materialText() {
  if (!sel.materialGesetzt) return null;
  const teile = Object.entries(sel.materialien).filter(([, a]) => a > 0)
    .map(([id, a]) => `${a} % ${byId(ctx.daten.materialien, id)?.name ?? id}`);
  return teile.length ? teile.join(', ') : 'Ohne Aufschlag';
}

function markenText() {
  if (!sel.markeGesetzt) return null;
  const d = ctx.daten;
  if (sel.lens) return sel.lensMarke.trim() || 'Google Lens';
  if (sel.marke) return byId(d.marken, sel.marke)?.name;
  if (sel.stufe) return `Stufe ${byId(d.stufen, sel.stufe)?.name}`;
  return 'Unbekannt / No-Name';
}

function weiter() {
  const offen = schritte().find((s) => s.id !== 'ergebnis' && !s.fertig);
  gehe(offen ? offen.id : 'ergebnis');
}

function gehe(schritt) {
  aktuell = schritt;
  if (schritt === 'marke') { suchtext = ''; stufenAuswahlOffen = false; aktiverBuchstabe = null; }
  render();
  document.querySelector('.buehne')?.scrollTo?.({ top: 0 });
  window.scrollTo({ top: 0 });
  if (schritt !== 'ergebnis') {
    const s = schritte().find((x) => x.id === schritt);
    if (s) sprich(schritt === 'art' ? `Welche Art ${byId(ctx.daten.kategorien, sel.kategorie)?.name}?` : s.titel);
  }
}

function neuesTeil() {
  if (methode === 'ordner') { setzeOrdnerZurueck(); render(); window.scrollTo({ top: 0 }); return; }
  sel = neueAuswahl();
  uebernimmWartende();
  gehe('kategorie');
}

// ---------- Rendering ----------
function render() {
  if (location.hash === '#admin') {
    // Oben rechts „Preisliste“: immer die Liste der Methode, die gerade gewählt ist.
    if (methode === 'ordner') {
      zeigeOrdnerAdmin(app, { filialeId: ctx.filiale.id, filialeName: ctx.daten?.filiale?.name ?? ctx.filiale.name, daten: ordnerDaten(), schliessen: () => { location.hash = ''; } });
    } else zeigeAdmin(app, ctx, () => { location.hash = ''; });
    return;
  }
  if (methode === 'ordner') {
    leere(app, methodenReiter(), renderOrdner({ kachel, lensKnopf, lensHilfe, haptik, sprich, feiereFund, render }));
    app.querySelector('.schritt-chip.aktiv')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    return;
  }
  const liste = schritte();
  const index = Math.max(0, liste.findIndex((s) => s.id === aktuell));
  leere(app,
    methodenReiter(),
    ctx.daten.platzhalter && h('p', { class: 'hinweisband', role: 'note' },
      'Entwurf mit Platzhalter-Preisen. Die echte Preisliste der Filiale wird noch eingepflegt.'),
    h('div', { class: 'ablauf' },
      renderUebersicht(liste, index),
      h('section', { class: 'buehne', 'aria-live': 'polite' }, renderSchritt(liste[index], index))));
  // Auf dem Handy den aktiven Schritt in der waagerechten Leiste sichtbar halten.
  app.querySelector('.schritt-chip.aktiv')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function renderUebersicht(liste, index) {
  return h('nav', { class: 'uebersicht', 'aria-label': 'Ihre Auswahl' },
    h('ol', {},
      liste.map((s, i) => {
        const erreichbar = i <= index || s.fertig || liste.slice(0, i).every((x) => x.fertig);
        return h('li', { class: `schritt-chip${i === index ? ' aktiv' : ''}${s.fertig ? ' fertig' : ''}` },
          h('button', { type: 'button', disabled: !erreichbar || i === index, onclick: () => gehe(s.id), 'aria-current': i === index ? 'step' : null },
            h('span', { class: 'nr' }, s.fertig ? '✓' : i + 1),
            h('span', { class: 'chip-text' },
              h('span', { class: 'chip-label' }, s.kurz),
              s.fertig && s.wert && h('span', { class: 'chip-wert' }, s.wert))));
      })),
    index > 0 && h('button', { type: 'button', class: 'knopf knopf-leise neu-knopf', onclick: neuesTeil }, 'Von vorn'));
}

function kopfzeile(schritt, index, ...extra) {
  return h('div', { class: 'schritt-kopf' },
    index > 0 && h('button', { type: 'button', class: 'zurueck', onclick: () => gehe(schritte()[index - 1].id), 'aria-label': 'Zurück' }, '‹'),
    h('h2', {}, schritt.titel),
    ...extra);
}

// Ein Icon ist entweder ein Emoji oder ein Bildpfad (z. B. icons/rock.svg).
const istBildIcon = (icon) => typeof icon === 'string' && /\.(svg|png|webp)$/i.test(icon);
const iconText = (icon) => (icon && !istBildIcon(icon) ? `${icon} ` : '');

function kachel({ titel, unter, icon, badge, aktiv, klasse = '', onclick }) {
  return h('button', { type: 'button', class: `kachel ${klasse}${aktiv ? ' gewaehlt' : ''}`, onclick, 'aria-pressed': aktiv ? 'true' : null },
    icon && h('span', { class: 'kachel-icon', 'aria-hidden': 'true' },
      istBildIcon(icon) ? h('img', { src: icon, alt: '', class: 'kachel-bild', width: 32, height: 32 }) : icon),
    h('span', { class: 'kachel-titel' }, titel),
    unter && h('span', { class: 'kachel-unter' }, unter),
    badge && h('span', { class: `badge stufe-${badge.id}` }, badge.name));
}

function renderSchritt(schritt, index) {
  const d = ctx.daten;
  switch (schritt.id) {
    case 'kategorie':
      return [kopfzeile(schritt, index),
        renderSchnellwege(),
        h('div', { class: 'kacheln' }, d.kategorien.map((k) => kachel({
          titel: k.name, icon: k.icon, aktiv: sel.kategorie === k.id,
          onclick: () => {
            if (sel.kategorie !== k.id) { sel.art = null; sel.produktGesetzt = false; sel.produkt = null; sel.materialien = {}; sel.materialGesetzt = false; }
            sel.kategorie = k.id; weiter();
          },
        })))];
    case 'art': {
      const kat = byId(d.kategorien, sel.kategorie);
      return [kopfzeile({ ...schritt, titel: `Welche Art ${kat.name}?` }, index),
        h('div', { class: 'kacheln' }, (kat.arten ?? []).map((a) => kachel({
          titel: a.name, icon: a.icon, unter: `Grundpreis ${formatEuro(a.grundpreis)}`, aktiv: sel.art === a.id,
          onclick: () => {
            if (sel.art !== a.id) { sel.materialien = {}; sel.materialGesetzt = false; }
            sel.art = a.id; weiter();
          },
        })))];
    }
    case 'marke':
      return renderMarke(schritt, index);
    case 'produkt': {
      const produkte = produkteFuer(d, sel.marke, sel.kategorie);
      return [kopfzeile(schritt, index),
        h('p', { class: 'erklaerung' }, 'Für diese Marke gibt es feste Preise aus der Liste.'),
        h('div', { class: 'kacheln' },
          produkte.map((p) => kachel({ titel: p.name, unter: `Listenpreis ${formatEuro(p.preis)}`, aktiv: sel.produkt === p.id,
            onclick: () => { sel.produkt = p.id; sel.produktGesetzt = true; weiter(); } })),
          kachel({ titel: 'Anderes Modell', unter: 'Preis nach Formel', klasse: 'kachel-neutral', aktiv: sel.produktGesetzt && !sel.produkt,
            onclick: () => { sel.produkt = null; sel.produktGesetzt = true; weiter(); } }))];
    }
    case 'material':
      return renderMaterial(schritt, index);
    case 'neupreis':
      return renderNeupreis(schritt, index, true);
    case 'preisschild':
      return renderNeupreis(schritt, index, false);
    case 'zustand':
      return [kopfzeile(schritt, index),
        h('div', { class: 'kacheln kacheln-breit' }, d.zustaende.map((z) => kachel({
          titel: z.name, unter: z.beschreibung, aktiv: sel.zustand === z.id,
          badge: { id: 'faktor', name: formatFaktor(z.faktor) },
          onclick: () => { sel.zustand = z.id; weiter(); },
        })))];
    case 'ergebnis':
      return renderErgebnis(schritt, index);
    default:
      return null;
  }
}

// Zwei Abkürzungen auf der Startseite. Erklärung nur auf Wunsch über das „?“.
function renderSchnellwege() {
  const wege = [
    { id: 'preisschild', titel: 'Neupreis bekannt', icon: '🏷️',
      hilfe: 'Für Teile mit Preisschild oder bekanntem Neupreis: Neupreis eintragen, der Gebrauchtpreis wird direkt berechnet. Marke, Material und Zustand sind nicht nötig.',
      start: () => { sel = neueAuswahl(); sel.preisschild = true; gehe('preisschild'); } },
    { id: 'lens', titel: 'Teil unbekannt', icon: '📷',
      hilfe: 'Für Teile, bei denen Marke oder Wert unklar sind: Mit Google Lens fotografieren, den Neupreis eines passenden Treffers eintragen und den Zustand wählen.',
      start: () => { sel = neueAuswahl(); Object.assign(sel, { lensStart: true, lens: true }); gehe('neupreis'); } },
  ];
  const erklaerung = h('p', { class: 'schnellweg-hilfe', id: 'schnellweg-hilfe', role: 'note', hidden: true });
  let offen = null;
  const fragen = [];
  const zeige = (w, knopf) => {
    offen = offen === w.id ? null : w.id;
    erklaerung.hidden = !offen;
    erklaerung.textContent = offen ? w.hilfe : '';
    fragen.forEach((f) => f.setAttribute('aria-expanded', String(f === knopf && !!offen)));
    if (offen) sprich(w.hilfe, false);
  };
  return h('div', { class: 'schnellwege' },
    h('div', { class: 'schnellweg-reihe' }, wege.map((w) => {
      const frage = h('button', { type: 'button', class: 'schnellweg-frage', 'aria-label': `Was ist „${w.titel}“?`,
        'aria-expanded': 'false', 'aria-controls': 'schnellweg-hilfe', onclick: () => zeige(w, frage) }, '?');
      fragen.push(frage);
      return h('div', { class: 'schnellweg' },
        h('button', { type: 'button', class: 'schnellweg-knopf', onclick: w.start },
          h('span', { class: 'schnellweg-icon', 'aria-hidden': 'true' }, w.icon), h('span', {}, w.titel)),
        frage);
    })),
    erklaerung);
}

function renderMarke(schritt, index) {
  const d = ctx.daten;
  const stufeName = (id) => byId(d.stufen, id);
  const waehleMarke = (m) => {
    if (sel.marke !== m.id) { sel.produkt = null; sel.produktGesetzt = false; }
    Object.assign(sel, { marke: m.id, stufe: null, markeGesetzt: true, lens: false, neupreis: null }); weiter();
  };
  const waehleStufe = (s) => {
    Object.assign(sel, { marke: null, stufe: s.id, markeGesetzt: true, produkt: null, produktGesetzt: false, lens: false, neupreis: null }); weiter();
  };
  const unbekannt = () => {
    Object.assign(sel, { marke: null, stufe: null, markeGesetzt: true, produkt: null, produktGesetzt: false, lens: false, neupreis: null }); weiter();
  };
  const perLens = () => {
    Object.assign(sel, { marke: null, stufe: null, markeGesetzt: true, produkt: null, produktGesetzt: false, lens: true }); weiter();
  };

  const ergebnisse = h('div', { class: 'marken-ergebnisse' });
  const oben = h('div', { class: 'marken-schnell' });
  const vorhanden = new Set(d.marken.map((m) => buchstabe(m.name)));
  const leiste = h('div', { class: 'abc', role: 'group', 'aria-label': 'Marken nach Anfangsbuchstabe' });
  const zeichneLeiste = () => leere(leiste, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map((b) => h('button', {
    type: 'button', class: `abc-knopf${aktiverBuchstabe === b ? ' aktiv' : ''}`, disabled: !vorhanden.has(b),
    'aria-pressed': String(aktiverBuchstabe === b), 'aria-label': b === '#' ? 'Marken mit Ziffer oder Zeichen' : `Marken mit ${b}`,
    onclick: () => {
      aktiverBuchstabe = aktiverBuchstabe === b ? null : b;
      suchtext = ''; suche.value = '';
      zeichneLeiste(); zeichneErgebnisse();
      if (aktiverBuchstabe) sprich(`Marken mit ${b}`);
      // Nur scrollen, wenn die Liste sonst unterhalb des sichtbaren Bereichs beginnt (z. B. auf dem Handy).
      if (ergebnisse.getBoundingClientRect().top > window.innerHeight * 0.6) ergebnisse.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
  }, b)));

  const zeichneErgebnisse = () => {
    let titel;
    let treffer;
    if (suchtext) { titel = `Treffer für „${suchtext}“`; treffer = sucheMarken(d.marken, suchtext); }
    else if (aktiverBuchstabe) {
      titel = aktiverBuchstabe === '#' ? 'Marken mit Ziffer oder Zeichen' : `Marken mit ${aktiverBuchstabe}`;
      treffer = d.marken.filter((m) => buchstabe(m.name) === aktiverBuchstabe).sort((x, y) => x.name.localeCompare(y.name, 'de'));
    } else { titel = 'Häufige Marken'; treffer = d.marken.filter((m) => m.haeufig).sort((x, y) => x.name.localeCompare(y.name, 'de')); }
    const kompakt = !!(suchtext || aktiverBuchstabe);
    const stufenKacheln = h('div', { class: 'kacheln kacheln-stufen' }, d.stufen.map((s) => kachel({
      titel: s.name, unter: s.beschreibung, klasse: `kachel-stufe stufe-${s.id}`, aktiv: sel.markeGesetzt && sel.stufe === s.id,
      onclick: () => waehleStufe(s),
    })));
    leere(ergebnisse,
      h('h3', { class: 'zwischentitel' }, titel, treffer.length > 0 && kompakt && h('span', { class: 'anzahl' }, ` (${treffer.length})`)),
      treffer.length
        ? h('div', { class: `kacheln${kompakt ? ' kacheln-kompakt' : ''}` }, treffer.slice(0, suchtext ? 40 : 200).map((m) => kachel({
          titel: m.name, badge: stufeName(m.stufe), aktiv: sel.marke === m.id, onclick: () => waehleMarke(m),
        })))
        : h('p', { class: 'erklaerung' }, 'Diese Marke steht noch nicht in der Liste. Wie hochwertig ist sie ungefähr?'),
      suchtext && !treffer.length && !stufenAuswahlOffen && stufenKacheln);
    // Abkürzungen oben und am Ende der Liste, damit man sie von überall schnell erreicht.
    // Die Preisstufen klappen dort auf, wo man „Marke nicht dabei“ angetippt hat.
    const reihe = (ort) => [
      h('div', { class: 'kacheln kacheln-schnell' },
        kachel({ titel: 'Unbekannt / No-Name', unter: 'ohne Markenaufschlag', icon: '❔', klasse: 'kachel-neutral',
          aktiv: sel.markeGesetzt && !sel.marke && !sel.stufe && !sel.lens, onclick: unbekannt }),
        kachel({ titel: 'Mit Google Lens suchen', unter: 'Foto machen, Neupreis eintragen', icon: '📷', klasse: 'kachel-neutral',
          aktiv: sel.lens, onclick: perLens }),
        kachel({ titel: 'Marke nicht dabei', unter: 'Preisstufe selbst wählen', icon: '🏷️', klasse: 'kachel-neutral',
          aktiv: stufenAuswahlOffen === ort || (sel.markeGesetzt && !!sel.stufe),
          onclick: () => { stufenAuswahlOffen = stufenAuswahlOffen === ort ? false : ort; zeichneErgebnisse(); } })),
      stufenAuswahlOffen === ort && [h('h3', { class: 'zwischentitel' }, 'Preisstufe wählen'), stufenKacheln]];
    leere(oben, reihe('oben'));
    ergebnisse.append(h('div', { class: 'marken-schnell marken-schnell-unten' }, reihe('unten')));
  };

  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Marke suchen', value: suchtext,
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'search', 'aria-label': 'Marke suchen',
    oninput: (e) => {
      suchtext = e.target.value;
      if (aktiverBuchstabe) { aktiverBuchstabe = null; zeichneLeiste(); }
      zeichneErgebnisse();
    },
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      const treffer = sucheMarken(d.marken, suchtext);
      if (treffer.length === 1) waehleMarke(treffer[0]);
      e.target.blur();
    },
  });
  zeichneLeiste();
  zeichneErgebnisse();
  return [kopfzeile(schritt, index), oben, suche, leiste, ergebnisse];
}

function renderMaterial(schritt, index) {
  const d = ctx.daten;
  const bereich = h('div', { class: 'material' });
  const rest = () => 100 - anteilSumme(sel.materialien);

  const zusammenfassung = h('p', { class: 'material-summe', 'aria-live': 'polite' });
  const aktualisiereSumme = () => {
    const auf = materialAufschlag(d, sel.materialien).prozent;
    leere(zusammenfassung,
      h('span', {}, `Rest ohne Aufschlag (${d.einstellungen.materialHinweis ?? 'Baumwolle, Synthetik, Sonstiges'}): `, h('strong', {}, `${rest()} %`)),
      h('span', {}, 'Materialaufschlag: ', h('strong', {}, formatAufschlag(auf))));
  };

  const zeichne = () => {
    const gewaehlt = Object.keys(sel.materialien);
    const zeilen = gewaehlt.map((id) => {
      const m = byId(d.materialien, id);
      const wertText = h('span', { class: 'anteil-wert' }, `${sel.materialien[id]} %`);
      const setze = (v, neuZeichnen) => {
        const max = sel.materialien[id] + rest();
        sel.materialien[id] = Math.max(5, Math.min(max, Math.round(v / 5) * 5));
        if (neuZeichnen) zeichne();
        else { wertText.textContent = `${sel.materialien[id]} %`; regler.value = sel.materialien[id]; aktualisiereSumme(); }
      };
      const regler = h('input', { type: 'range', min: 5, max: 100, step: 5, value: sel.materialien[id], 'aria-label': `Anteil ${m.name}`,
        oninput: (e) => setze(Number(e.target.value), false) });
      return h('div', { class: 'anteil-zeile' },
        h('div', { class: 'anteil-kopf' },
          h('span', { class: 'anteil-name' }, m.name, h('span', { class: 'anteil-auf' }, ` ${formatAufschlag(m.aufschlag)} bei 100 %`)),
          h('button', { type: 'button', class: 'loeschen', 'aria-label': `${m.name} entfernen`, onclick: () => { delete sel.materialien[id]; zeichne(); } }, '✕')),
        h('div', { class: 'anteil-steuerung' },
          h('button', { type: 'button', class: 'rund', 'aria-label': 'Weniger', onclick: () => setze(sel.materialien[id] - 5, false) }, '−'),
          regler,
          h('button', { type: 'button', class: 'rund', 'aria-label': 'Mehr', onclick: () => setze(sel.materialien[id] + 5, false) }, '+'),
          wertText));
    });
    const frei = materialienFuer(d, sel.kategorie, sel.art).filter((m) => !(m.id in sel.materialien));
    leere(bereich,
      zeilen.length > 0 && h('div', { class: 'anteile' }, zeilen),
      zeilen.length > 0 && zusammenfassung,
      frei.length > 0 && h('h3', { class: 'zwischentitel' }, zeilen.length ? 'Weiteres Material hinzufügen' : `Typisch für ${artObjekt()?.name ?? 'dieses Teil'}`),
      h('div', { class: 'kacheln' }, frei.map((m) => kachel({
        titel: m.name, unter: `${formatAufschlag(m.aufschlag)} bei 100 %`,
        onclick: () => {
          if (rest() > 0) sel.materialien[m.id] = rest();
          else {
            // Schon 100 % verteilt: dem größten Anteil 10 % abnehmen, damit das neue Material Platz hat.
            const [groesstes] = Object.entries(sel.materialien).sort((a, b) => b[1] - a[1])[0];
            if (sel.materialien[groesstes] <= 10) return;
            sel.materialien[groesstes] -= 10;
            sel.materialien[m.id] = 10;
          }
          zeichne();
        },
      }))),
      h('div', { class: 'aktionen' },
        h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => { sel.materialGesetzt = true; weiter(); } },
          zeilen.length ? 'Weiter' : 'Nichts davon (z. B. Baumwolle, Synthetik), weiter')));
    aktualisiereSumme();
  };
  zeichne();
  return [kopfzeile(schritt, index),
    h('p', { class: 'erklaerung' }, 'Material vom Etikett mit Anteil eintragen, z. B. 90 % Wolle. Nur hochwertige Materialien geben einen Aufschlag, alles andere zählt ohne Aufschlag.'),
    bereich];
}

// ---------- Google Lens öffnen ----------
// Es gibt keine offizielle Schnittstelle. Wir versuchen, die App direkt zu öffnen,
// und zeigen eine Anleitung, falls das nicht klappt (z. B. App fehlt oder der Browser blockiert).
function geraet() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}
const LENS = {
  // iOS: Lens steckt in der Google-App.
  ios: { app: 'googleapp://lens', laden: 'https://apps.apple.com/de/app/google/id284815942', ladenName: 'Google-App im App Store' },
  // Android: eigene Google-Lens-App; fehlt sie, öffnet Android den Play Store.
  android: { app: 'intent://#Intent;package=com.google.ar.lens;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end',
    laden: 'https://play.google.com/store/apps/details?id=com.google.ar.lens', ladenName: 'Google Lens im Play Store' },
  desktop: { app: 'https://lens.google.com/', laden: null },
};
let lensHilfeElement = null;

function lensHilfe() {
  const g = geraet();
  const info = LENS[g];
  lensHilfeElement = h('div', { class: 'lens-hilfe', hidden: g === 'desktop' ? true : null },
    h('p', {}, g === 'ios'
      ? 'Öffnet sich Google Lens nicht? Google-App öffnen und rechts in der Suchleiste auf das Kamera-Symbol tippen. Danach zurück in den Preisfinder wechseln.'
      : 'Öffnet sich Google Lens nicht? Google-App öffnen und in der Suchleiste auf das Kamera-Symbol tippen. Danach zurück in den Preisfinder wechseln.'),
    info.laden && h('p', {}, 'Noch keine App? ', h('a', { href: info.laden, target: '_blank', rel: 'noopener' }, info.ladenName)));
  return lensHilfeElement;
}

function lensKnopf() {
  const g = geraet();
  const info = LENS[g];
  return h('a', {
    class: 'knopf knopf-haupt', href: info.app,
    ...(g === 'desktop' ? { target: '_blank', rel: 'noopener' } : {}),
    onclick: (e) => {
      if (g === 'desktop') return;
      e.preventDefault();
      // App-Link auf oberster Ebene öffnen, auch wenn die Seite eingebettet läuft.
      try { (window.top ?? window).location.href = info.app; } catch { window.location.href = info.app; }
      // Bleibt die Seite sichtbar, ging die App nicht auf: Anleitung hervorheben.
      setTimeout(() => {
        if (document.visibilityState === 'visible' && lensHilfeElement) {
          lensHilfeElement.hidden = false;
          lensHilfeElement.classList.add('hervorgehoben');
        }
      }, 1500);
    },
  }, '📷 Google Lens öffnen');
}

// Google Lens als externer Dienst: Die App öffnet Lens, liest aber nichts automatisch aus.
// Den Neupreis tippt man selbst ab, daraus wird ein fester Anteil als Ladenpreis.
function renderNeupreis(schritt, index, lens) {
  const d = ctx.daten;
  const anteil = d.einstellungen.neupreisAnteil ?? 100 / 3;
  const lesen = (text) => {
    const z = Number(String(text).replace(/[^0-9,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    return Number.isFinite(z) && z > 0 ? Math.round(z * 100) / 100 : null;
  };
  // Live-Rechner: Der Gebrauchtpreis erscheint beim Tippen, ohne extra Knopf.
  const preisAnzeige = h('p', { class: 'preis' });
  const rechenweg = h('p', { class: 'neupreis-vorschau' });
  const karte = h('div', { class: 'preis-karte neupreis-karte', role: 'status', 'aria-live': 'polite' },
    h('p', { class: 'preis-label' }, 'Gebrauchtpreis'), preisAnzeige, rechenweg);
  const shopping = h('a', { class: 'knopf knopf-leise', target: '_blank', rel: 'noopener' }, 'Neupreis bei Google Shopping suchen');
  const aktualisiere = () => {
    const ok = sel.neupreis > 0;
    if (ok) {
      const r = berechnePreis(d, { neupreis: sel.neupreis, neupreisQuelle: lens ? 'lens' : 'preisschild' });
      preisAnzeige.textContent = formatEuro(r.preis);
      rechenweg.textContent = `${formatAnteil(anteil)} von ${formatEuro(sel.neupreis)}${Math.abs(r.preis - r.rohwert) >= 0.005 ? `, gerundet von ${formatEuro(r.rohwert)}` : ''}`;
    } else {
      preisAnzeige.textContent = '–';
      rechenweg.textContent = `Neupreis eintragen. Der Gebrauchtpreis ist ${formatAnteil(anteil)} davon.`;
    }
    karte.classList.toggle('leer', !ok);
    const begriff = [sel.lensMarke.trim(), artObjekt()?.name ?? byId(d.kategorien, sel.kategorie)?.name].filter(Boolean).join(' ') || 'Kleidung';
    shopping.href = `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(begriff)}`;
  };
  const preisFeld = h('input', {
    type: 'text', inputmode: 'decimal', class: 'neupreis-feld', id: 'neupreis-feld', autocomplete: 'off', size: 6,
    placeholder: '0,00', value: sel.neupreis ? String(sel.neupreis).replace('.', ',') : '',
    oninput: (e) => { sel.neupreis = lesen(e.target.value); aktualisiere(); },
  });
  const leeren = h('button', { type: 'button', class: 'feld-leeren', 'aria-label': 'Neupreis löschen', onclick: () => {
    preisFeld.value = ''; sel.neupreis = null; aktualisiere(); preisFeld.focus();
  } }, '✕');
  const markeFeld = h('input', {
    type: 'text', class: 'suchfeld', id: 'lens-marke', autocomplete: 'off', placeholder: 'z. B. Esprit', value: sel.lensMarke,
    oninput: (e) => { sel.lensMarke = e.target.value; aktualisiere(); },
  });
  aktualisiere();
  const formular = h('form', { class: 'neupreis-form', onsubmit: (e) => { e.preventDefault(); preisFeld.blur(); } },
    h('label', { class: 'neupreis-label', for: 'neupreis-feld' }, 'Neupreis in Euro'),
    h('div', { class: 'neupreis-zeile' }, h('div', { class: 'feld-mit-x' }, preisFeld, leeren), h('span', { class: 'neupreis-euro', 'aria-hidden': 'true' }, '€')),
    karte,
    lens && [h('label', { class: 'neupreis-label', for: 'lens-marke' }, 'Marke, falls erkannt (freiwillig)'), markeFeld],
    h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: neuesTeil }, 'Nächstes Kleidungsstück')));
  if (!lens) {
    setTimeout(() => preisFeld.focus({ preventScroll: true }));
    return [kopfzeile(schritt, index),
      formular];
  }
  return [kopfzeile(schritt, index),
    h('ol', { class: 'lens-schritte' },
      h('li', {}, 'Google Lens öffnen und das Teil fotografieren, am besten mit Etikett.'),
      h('li', {}, 'Bei den Treffern unter „Shopping“ ein passendes, neues Teil suchen.'),
      h('li', {}, 'Den Neupreis hier eintragen.')),
    h('div', { class: 'aktionen aktionen-links' },
      lensKnopf(),
      shopping),
    lensHilfe(),
    formular];
}

function renderErgebnis(schritt, index) {
  const d = ctx.daten;
  const offen = schritte().filter((s) => s.id !== 'ergebnis' && !s.fertig);
  if (offen.length) { setTimeout(() => gehe(offen[0].id)); return null; }
  const mitNeupreis = sel.lens || sel.preisschild;
  const r = berechnePreis(d, mitNeupreis
    ? { ...sel, neupreisQuelle: sel.lens ? 'lens' : 'preisschild', zustand: sel.preisschild ? null : sel.zustand }
    : { ...sel, neupreis: null });
  const kat = byId(d.kategorien, sel.kategorie);
  const endpreis = r.preis;
  const label = sel.preisschild ? 'Neupreis bekannt' : !kat ? `Google Lens${sel.lensMarke.trim() ? ` · ${sel.lensMarke.trim()}` : ''}` : `${iconText(r.art?.icon ?? kat.icon)}${r.art?.name ?? kat.name} · ${markenText()}`;
  const badge = sel.preisschild ? h('span', { class: 'badge stufe-lens' }, `${formatAnteil(d.einstellungen.neupreisAnteil ?? 100 / 3)} vom Neupreis`)
    : sel.lens ? h('span', { class: 'badge stufe-lens' }, 'Über Google Lens')
      : h('span', { class: `badge stufe-${r.stufe.id}` }, `Stufe ${r.stufe.name}`);
  haptik('ergebnis');
  // Nur einmal pro Teil feiern, nicht bei jedem Neuzeichnen.
  const fundKey = `${sel.marke ?? sel.stufe}|${sel.art}`;
  if (!mitNeupreis && sel.gefeiert !== fundKey) { sel.gefeiert = fundKey; feiereFund(r.stufe.id, sel.marke ? byId(d.marken, sel.marke)?.name : null); }
  sprich(`Preis: ${formatEuro(endpreis).replace(/\u00a0/g, ' ')}. ${r.hinweise.join(' ')}`);

  return [kopfzeile(schritt, index),
    h('div', { class: 'ergebnis' },
      h('div', { class: 'preis-karte', role: 'status' },
        h('p', { class: 'preis-label' }, label),
        h('p', { class: 'preis' }, formatEuro(endpreis)),
        badge),
      h('div', { class: 'rechenweg' },
        h('h3', {}, 'So kommt der Preis zustande'),
        h('dl', {}, r.posten.map((p) => [h('dt', {}, p.label), h('dd', {}, p.wert)])),
        r.hinweise.map((t) => h('p', { class: 'warnung' }, t)))),
    h('div', { class: 'aktionen' },
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: neuesTeil }, 'Nächstes Kleidungsstück'))];
}

// ---------- Neue Preisliste aus GitHub ----------
// Neue Preise werden nicht mitten in einer Preisermittlung getauscht,
// sondern beim nächsten Teil (oder sofort, wenn gerade nichts ausgewählt ist).
const mittenDrin = () => location.hash === '#admin' || (methode === 'ordner' && ordnerMittenDrin()) || aktuell !== 'kategorie' || sel.kategorie || sel.neupreis || sel.preisschild || sel.lensStart;

function uebernimmWartende() {
  if (!ctx.wartend) return;
  ctx.daten = ctx.wartend;
  ctx.wartend = null;
}

let pruefungLaeuft = false;
async function pruefeNeuePreise() {
  if (!ctx.filiale || pruefungLaeuft || !navigator.onLine) return;
  pruefungLaeuft = true;
  try {
    // Ordner-Preisliste: nur neu zeichnen, wenn gerade nichts ausgewählt ist.
    if (await ladeOrdner() && methode === 'ordner' && !ordnerMittenDrin() && location.hash !== '#admin') render();
    if (!NEUE_METHODE_AN) return;
    const neu = await ladeDaten(ctx.filiale.id);
    if (JSON.stringify(neu) === JSON.stringify(ctx.wartend ?? ctx.daten)) return;
    ctx.wartend = neu;
    if (!mittenDrin()) { uebernimmWartende(); render(); }
  } catch { /* offline, später erneut */ } finally {
    pruefungLaeuft = false;
  }
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pruefeNeuePreise(); });
window.addEventListener('online', () => pruefeNeuePreise());
setInterval(() => { if (document.visibilityState === 'visible') pruefeNeuePreise(); }, 60 * 1000);

// ---------- Start ----------
async function start() {
  beobachteTitel(document.getElementById('app'));
  initAnsicht(document.getElementById('ansicht-knopf'), { geaendert: () => { if (ctx.filiale) render(); } });
  try {
    raeumeAlteLokaleDatenAuf();
    if (NEUE_METHODE_AN) {
      ctx.filialen = await ladeFilialen();
      ctx.filiale = aktiveFiliale(ctx.filialen);
      ctx.daten = await ladeDaten(ctx.filiale.id);
    } else ctx.filiale = ORDNER_GERAET;
    await ladeOrdner();
    render();
    // Hinweis „Als App auf den Home-Bildschirm“ oben, bis er weggeklickt oder die App installiert ist.
    const hinweis = installHinweis();
    if (hinweis) document.querySelector('.kopf').after(hinweis);
    // Beim allerersten Start die Einführung, sonst der Gruß des Tages.
    if (!zeigeEinfuehrung()) begruesse();
  } catch (e) {
    leere(app, h('div', { class: 'fehler' }, h('h2', {}, 'Die Preisliste konnte nicht geladen werden.'), h('p', {}, String(e.message ?? e))));
  }
}

window.addEventListener('hashchange', () => {
  // Nach dem Admin-Bereich mit frischer Auswahl starten, da sich Marken oder Preise geändert haben können.
  if (location.hash !== '#admin') { sel = neueAuswahl(); aktuell = 'kategorie'; }
  uebernimmWartende();
  document.body.classList.toggle('admin-modus', location.hash === '#admin');
  render();
});
document.body.classList.toggle('admin-modus', location.hash === '#admin');
document.getElementById('admin-link').addEventListener('click', (e) => {
  e.preventDefault();
  location.hash = location.hash === '#admin' ? '' : '#admin';
});
document.getElementById('logo-link').addEventListener('click', (e) => {
  e.preventDefault();
  if (location.hash === '#admin') location.hash = '';
  else neuesTeil();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // Neue Fassung gleich beim Start übernehmen, damit niemand zweimal neu laden muss.
  // Mitten in der Arbeit nicht neu laden: dann gilt die neue Fassung beim nächsten Öffnen.
  const hatteAlte = !!navigator.serviceWorker.controller;
  const geladen = Date.now();
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hatteAlte && Date.now() - geladen < 15000) location.reload();
  });
}

start();
