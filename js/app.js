import { h, leere } from './dom.js';
import { anteilSumme, berechnePreis, buchstabe, formatAufschlag, formatEuro, formatFaktor, materialAufschlag, materialienFuer, produkteFuer, sucheMarken } from './pricing.js';
import { initAnsicht, sprich } from './ansicht.js';
import { aktiveFiliale, ladeDaten, ladeFilialen } from './store.js';
import { zeigeAdmin } from './admin.js';

const app = document.getElementById('app');
const filialName = document.getElementById('filiale-name');

const ctx = {
  filialen: null,
  filiale: null,
  daten: null,
  lokalGeaendert: false,
};

// ---------- Zustand des Klick-Ablaufs ----------
let sel = neueAuswahl();
let aktuell = 'kategorie';
let suchtext = '';
let stufenAuswahlOffen = false;
let aktiverBuchstabe = null;

function neueAuswahl() {
  return { kategorie: null, art: null, markeGesetzt: false, marke: null, stufe: null, produktGesetzt: false, produkt: null, materialien: {}, materialGesetzt: false, zustand: null };
}

const byId = (list, id) => list.find((x) => x.id === id);

function schritte() {
  const d = ctx.daten;
  const liste = [
    { id: 'kategorie', titel: 'Was ist es?', kurz: 'Kategorie', fertig: !!sel.kategorie, wert: byId(d.kategorien, sel.kategorie)?.name },
    { id: 'art', titel: 'Welche Art genau?', kurz: 'Art', fertig: !!sel.art, wert: artObjekt()?.name },
    { id: 'marke', titel: 'Welche Marke?', kurz: 'Marke', fertig: sel.markeGesetzt, wert: markenText() },
  ];
  if (sel.markeGesetzt && produkteFuer(d, sel.marke, sel.kategorie).length) {
    liste.push({ id: 'produkt', titel: 'Welches Modell?', kurz: 'Modell', fertig: sel.produktGesetzt, wert: sel.produkt ? byId(d.produkte, sel.produkt)?.name : 'Anderes Modell' });
  }
  if (!sel.produkt && (!sel.art || materialienFuer(d, sel.kategorie, sel.art).length)) {
    liste.push({ id: 'material', titel: 'Welches Material?', kurz: 'Material', fertig: sel.materialGesetzt, wert: materialText() });
  }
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
  sel = neueAuswahl();
  gehe('kategorie');
}

// ---------- Rendering ----------
function render() {
  if (location.hash === '#admin') {
    zeigeAdmin(app, ctx, () => { location.hash = ''; });
    return;
  }
  const liste = schritte();
  const index = Math.max(0, liste.findIndex((s) => s.id === aktuell));
  leere(app,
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

function kachel({ titel, unter, icon, badge, aktiv, klasse = '', onclick }) {
  return h('button', { type: 'button', class: `kachel ${klasse}${aktiv ? ' gewaehlt' : ''}`, onclick, 'aria-pressed': aktiv ? 'true' : null },
    icon && h('span', { class: 'kachel-icon', 'aria-hidden': 'true' }, icon),
    h('span', { class: 'kachel-titel' }, titel),
    unter && h('span', { class: 'kachel-unter' }, unter),
    badge && h('span', { class: `badge stufe-${badge.id}` }, badge.name));
}

function renderSchritt(schritt, index) {
  const d = ctx.daten;
  switch (schritt.id) {
    case 'kategorie':
      return [kopfzeile(schritt, index),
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
          titel: a.name, unter: `Grundpreis ${formatEuro(a.grundpreis)}`, aktiv: sel.art === a.id,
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

function renderMarke(schritt, index) {
  const d = ctx.daten;
  const stufeName = (id) => byId(d.stufen, id);
  const waehleMarke = (m) => {
    if (sel.marke !== m.id) { sel.produkt = null; sel.produktGesetzt = false; }
    Object.assign(sel, { marke: m.id, stufe: null, markeGesetzt: true }); weiter();
  };
  const waehleStufe = (s) => {
    Object.assign(sel, { marke: null, stufe: s.id, markeGesetzt: true, produkt: null, produktGesetzt: false }); weiter();
  };
  const unbekannt = () => {
    Object.assign(sel, { marke: null, stufe: null, markeGesetzt: true, produkt: null, produktGesetzt: false }); weiter();
  };

  const ergebnisse = h('div', { class: 'marken-ergebnisse' });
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
      h('div', { class: 'kacheln' },
        kachel({ titel: 'Unbekannt / No-Name', unter: 'ohne Markenaufschlag', icon: '❔', klasse: 'kachel-neutral',
          aktiv: sel.markeGesetzt && !sel.marke && !sel.stufe, onclick: unbekannt }),
        !(suchtext && !treffer.length) && !stufenAuswahlOffen && kachel({ titel: 'Marke nicht dabei', unter: 'Preisstufe selbst wählen', icon: '🏷️', klasse: 'kachel-neutral',
          onclick: () => { stufenAuswahlOffen = true; zeichneErgebnisse(); } })),
      (stufenAuswahlOffen || (suchtext && !treffer.length)) && [h('h3', { class: 'zwischentitel' }, 'Preisstufe wählen'), stufenKacheln]);
  };

  const suche = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Marke suchen oder Buchstaben antippen', value: suchtext,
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
  return [kopfzeile(schritt, index), suche, leiste, ergebnisse];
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

function renderErgebnis(schritt, index) {
  const d = ctx.daten;
  const offen = schritte().filter((s) => s.id !== 'ergebnis' && !s.fertig);
  if (offen.length) { setTimeout(() => gehe(offen[0].id)); return null; }
  const r = berechnePreis(d, sel);
  const kat = byId(d.kategorien, sel.kategorie);
  sprich(`Preis: ${formatEuro(r.preis).replace(/\u00a0/g, ' ')}. ${r.hinweise.join(' ')}`);
  return [kopfzeile(schritt, index),
    h('div', { class: 'ergebnis' },
      h('div', { class: 'preis-karte', role: 'status' },
        h('p', { class: 'preis-label' }, `${kat.icon} ${r.art?.name ?? kat.name} · ${markenText()}`),
        h('p', { class: 'preis' }, formatEuro(r.preis)),
        h('span', { class: `badge stufe-${r.stufe.id}` }, `Stufe ${r.stufe.name}`)),
      h('div', { class: 'rechenweg' },
        h('h3', {}, 'So kommt der Preis zustande'),
        h('dl', {}, r.posten.map((p) => [h('dt', {}, p.label), h('dd', {}, p.wert)])),
        r.hinweise.map((t) => h('p', { class: 'warnung' }, t)))),
    h('div', { class: 'aktionen' },
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: neuesTeil }, 'Nächstes Teil'))];
}

// ---------- Start ----------
async function start() {
  initAnsicht(document.getElementById('ansicht-knopf'));
  try {
    ctx.filialen = await ladeFilialen();
    ctx.filiale = aktiveFiliale(ctx.filialen);
    Object.assign(ctx, await ladeDaten(ctx.filiale.id));
    filialName.textContent = `Filiale ${ctx.daten.filiale?.name ?? ctx.filiale.name}`;
    render();
  } catch (e) {
    leere(app, h('div', { class: 'fehler' }, h('h2', {}, 'Die Preisliste konnte nicht geladen werden.'), h('p', {}, String(e.message ?? e))));
  }
}

window.addEventListener('hashchange', () => {
  // Nach dem Admin-Bereich mit frischer Auswahl starten, da sich Marken oder Preise geändert haben können.
  if (location.hash !== '#admin') { sel = neueAuswahl(); aktuell = 'kategorie'; }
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
}

start();
