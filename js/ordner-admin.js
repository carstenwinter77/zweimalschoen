// Preisliste der Bewährten Methode (Ordner): ansehen und als Entwurf ändern.
// Gültig ist die Datei data/ordner/<filiale>.json im GitHub-Repository. Änderungen hier sind ein Entwurf
// auf diesem Gerät, bis die Datei in GitHub ersetzt wird. Die Preisliste der neuen Methode bleibt unberührt.
import { h, leere } from './dom.js';
import { slug, zahl } from './csv.js';
import { buchstabe } from './pricing.js';
import { download } from './store.js';
import { bereichsName } from './ordner-ansicht.js';

let tab = 'teile';
let bereich = 'teile';
let markenFilter = '';
let entwurf = null;
let geaendert = false;

const key = (id) => `zms:ordner-entwurf:${id}`;
function ladeEntwurf(id) {
  try { return JSON.parse(localStorage.getItem(key(id)) ?? 'null'); } catch { return null; }
}
function sichere(id, daten) {
  try {
    if (daten) localStorage.setItem(key(id), JSON.stringify(daten));
    else localStorage.removeItem(key(id));
  } catch { /* Speicher voll oder gesperrt */ }
}

const komma = (z) => (z == null ? '' : String(z).replace('.', ','));

function zahlFeld(wert, onchange, attrs = {}) {
  return h('input', {
    type: 'text', inputmode: 'decimal', class: 'zahl', value: komma(wert),
    onchange: (e) => {
      const roh = e.target.value.trim();
      if (!roh && attrs.leerErlaubt) { e.target.classList.remove('ungueltig'); onchange(null); return; }
      const z = zahl(roh);
      if (Number.isFinite(z) && z >= 0) { e.target.classList.remove('ungueltig'); onchange(z); }
      else e.target.classList.add('ungueltig');
    },
    'aria-label': attrs['aria-label'], placeholder: attrs.placeholder,
  });
}

const haken = (wert, label, onchange) => h('input', { type: 'checkbox', checked: !!wert, 'aria-label': label, onchange: (e) => onchange(e.target.checked) });

function loeschKnopf(name, onclick) {
  return h('button', { type: 'button', class: 'loeschen', 'aria-label': `${name} löschen`, onclick }, '✕');
}

function neueId(liste, name) {
  let id = slug(name);
  while (liste.some((x) => x.id === id)) id += '-2';
  return id;
}

/**
 * Zeigt die Preisliste der Bewährten Methode.
 * umgebung: { filialeId, filialeName, daten (gültige Ordnerdaten), schliessen }
 */
export function zeigeOrdnerAdmin(app, umgebung) {
  const { filialeId: fid, filialeName, daten, schliessen } = umgebung;
  const neuZeichnen = () => zeigeOrdnerAdmin(app, umgebung);
  if (!daten) {
    leere(app, h('div', { class: 'admin' }, h('p', { class: 'fehler' }, 'Die Preisliste der bewährten Methode konnte nicht geladen werden.')));
    return;
  }
  if (!entwurf) {
    const gespeichert = ladeEntwurf(fid);
    geaendert = !!gespeichert;
    entwurf = gespeichert ?? structuredClone(daten);
  }
  const d = entwurf;
  const speichern = () => {
    sichere(fid, d);
    if (!geaendert) { geaendert = true; neuZeichnen(); }
  };
  const fertig = () => { if (!geaendert) entwurf = null; schliessen(); };
  const herunterladen = () => download(`${fid}.json`, JSON.stringify(d, null, 2) + '\n', 'application/json');

  const verwerfen = h('button', { type: 'button', class: 'knopf knopf-leise', onclick: (e) => {
    const knopf = e.currentTarget;
    if (!knopf.dataset.bestaetigen) {
      knopf.dataset.bestaetigen = '1';
      knopf.textContent = 'Wirklich verwerfen? Nochmal tippen';
      setTimeout(() => { delete knopf.dataset.bestaetigen; knopf.textContent = 'Entwurf verwerfen'; }, 5000);
      return;
    }
    sichere(fid, null); entwurf = null; geaendert = false; neuZeichnen();
  } }, 'Entwurf verwerfen');

  const status = geaendert
    ? h('div', { class: 'hinweisband entwurf-hinweis', role: 'status' },
      h('p', {}, h('strong', {}, 'Entwurf mit Änderungen, nur auf diesem Gerät. '),
        'Im Laden gelten weiter die Preise aus GitHub. Damit die Änderungen für alle Geräte gelten: Entwurf herunterladen und in GitHub die Datei ',
        h('code', {}, `data/ordner/${fid}.json`), ' damit ersetzen, oder die Datei an Claude schicken.'),
      h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: herunterladen }, 'Entwurf herunterladen'), verwerfen))
    : h('span', { class: 'admin-status', role: 'status' },
      `Preise wie im Ordner (Stand ${d.stand ?? '03/2025'}). Sie kommen aus GitHub und sind auf allen Geräten gleich. Änderungen hier werden zuerst als Entwurf gespeichert.`);

  const tabs = [['teile', 'Teile & Grundpreise'], ['marken', 'Marken'], ['material', 'Material & Regeln'], ['neuware', 'Neuware']];
  const inhalt = tab === 'teile' ? teileTab(d, speichern, neuZeichnen)
    : tab === 'marken' ? markenTab(d, speichern, neuZeichnen)
      : tab === 'material' ? materialTab(d, speichern, neuZeichnen)
        : neuwareTab(d, speichern, neuZeichnen);

  leere(app, h('div', { class: 'admin' },
    h('div', { class: 'admin-kopf' },
      h('h2', {}, `Preisliste · Bewährte Methode · ${filialeName ?? ''}`),
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: fertig }, 'Fertig')),
    status,
    h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, name]) =>
      h('button', { type: 'button', role: 'tab', class: `tab${tab === id ? ' aktiv' : ''}`, 'aria-selected': String(tab === id),
        onclick: () => { tab = id; neuZeichnen(); } }, name))),
    h('div', { class: 'tab-inhalt' }, inhalt),
    !geaendert && h('p', { class: 'erklaerung' }, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: herunterladen }, 'Aktuelle Liste herunterladen'))));
}

// ---------- Teile ----------
function teileTab(d, speichern, neuZeichnen) {
  const liste = d.teile.filter((t) => t.bereich === bereich)
    .sort((a, b) => (bereich === 'teile' ? a.name.localeCompare(b.name, 'de') : 0));
  const zeilen = [];
  let letzter = null;
  for (const t of liste) {
    const b = bereich === 'teile' ? buchstabe(t.name) : null;
    if (b && b !== letzter) {
      letzter = b;
      zeilen.push(h('tr', { class: 'buchstabe-zeile' }, h('th', { colspan: 6, scope: 'colgroup' }, b)));
    }
    zeilen.push(h('tr', {},
      h('td', {}, h('input', { type: 'text', value: t.name, 'aria-label': 'Name', onchange: (e) => { t.name = e.target.value.trim() || t.name; speichern(); } })),
      h('td', {}, zahlFeld(t.von, (z) => { t.von = z; speichern(); }, { 'aria-label': `${t.name}: Grundpreis` })),
      h('td', {}, zahlFeld(t.bis, (z) => { if (z == null || z <= t.von) delete t.bis; else t.bis = z; speichern(); }, { 'aria-label': `${t.name}: bis`, leerErlaubt: true, placeholder: '–' })),
      h('td', { class: 'mitte' }, haken(t.ab, `${t.name}: ab-Preis`, (v) => { if (v) t.ab = true; else delete t.ab; speichern(); })),
      h('td', { class: 'mitte' }, haken(t.halbeMarke, `${t.name}: immer halber Markenaufschlag`, (v) => { if (v) t.halbeMarke = true; else delete t.halbeMarke; speichern(); })),
      h('td', {}, loeschKnopf(t.name, () => { d.teile = d.teile.filter((x) => x !== t); speichern(); neuZeichnen(); }))));
  }
  const neuName = h('input', { type: 'text', placeholder: 'Neues Teil', 'aria-label': 'Neues Teil' });
  const neuPreis = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'Preis', 'aria-label': 'Grundpreis' });
  return [
    h('p', { class: 'erklaerung' }, h('strong', {}, 'Grundpreis'), ' in Euro wie im Ordner. Bei einer Spanne steht der höhere Wert unter „bis“. ',
      h('strong', {}, '„ab“'), ' heißt: Preis ab diesem Wert. ', h('strong', {}, '„½ Marke“'), ' heißt: immer nur der halbe Markenaufschlag, wie bei Strick und Sweat.'),
    h('div', { class: 'segmente ordner-bereiche', role: 'group', 'aria-label': 'Liste' }, d.bereiche.map((b) => h('button', {
      type: 'button', class: `segment-knopf${bereich === b.id ? ' aktiv' : ''}`, 'aria-pressed': String(bereich === b.id),
      onclick: () => { bereich = b.id; neuZeichnen(); },
    }, bereichsName(b.name)))),
    h('form', { class: 'zeile-neu', onsubmit: (e) => {
      e.preventDefault();
      const name = neuName.value.trim();
      const von = zahl(neuPreis.value);
      if (!name || !Number.isFinite(von)) { neuPreis.classList.toggle('ungueltig', !Number.isFinite(von)); return; }
      d.teile.push({ id: neueId(d.teile, name), name, bereich, von });
      speichern(); neuZeichnen();
    } }, neuName, neuPreis, h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle tabelle-marken' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Teil'), h('th', {}, 'Preis €'), h('th', {}, 'bis €'), h('th', {}, 'ab'), h('th', {}, '½ Marke'), h('th', {}, ''))),
      h('tbody', {}, zeilen))),
  ];
}

// ---------- Marken ----------
function markenTab(d, speichern, neuZeichnen) {
  const tbody = h('tbody');
  const rahmen = h('div', { class: 'tabelle-scroll' });
  const leiste = h('div', { class: 'abc abc-admin', role: 'group', 'aria-label': 'Zu Buchstabe springen' });
  const zeile = (m) => {
    const a = m.aufschlag ?? {};
    const setze = (feld, z) => {
      m.aufschlag = { ...(m.aufschlag ?? { von: 0 }) };
      if (feld === 'bis' && (z == null || z <= m.aufschlag.von)) delete m.aufschlag.bis; else m.aufschlag[feld] = z;
      speichern();
    };
    return h('tr', {},
      h('td', {}, h('input', { type: 'text', value: m.name, 'aria-label': 'Markenname', onchange: (e) => { m.name = e.target.value.trim() || m.name; speichern(); } })),
      h('td', { class: 'mitte' }, haken(m.absprache, `${m.name}: Absprache`, (v) => {
        m.absprache = v;
        if (v) delete m.aufschlag; else m.aufschlag = m.aufschlag ?? { von: 0 };
        speichern(); zeichne();
      })),
      h('td', {}, m.absprache ? h('span', { class: 'leise' }, 'A') : zahlFeld(a.von, (z) => setze('von', z), { 'aria-label': `${m.name}: Aufschlag` })),
      h('td', {}, m.absprache ? '' : zahlFeld(a.bis, (z) => setze('bis', z), { 'aria-label': `${m.name}: bis`, leerErlaubt: true, placeholder: '–' })),
      h('td', {}, loeschKnopf(m.name, () => { d.marken = d.marken.filter((x) => x !== m); speichern(); zeichne(); })));
  };
  const zeichne = () => {
    const q = markenFilter.toLowerCase();
    const rang = (m) => { const x = buchstabe(m.name); return x === '#' ? '~' : x; };
    const liste = d.marken.filter((m) => !q || m.name.toLowerCase().includes(q))
      .sort((a, b) => rang(a).localeCompare(rang(b)) || a.name.localeCompare(b.name, 'de'));
    const zeilen = [];
    const vorhanden = new Set();
    let letzter = null;
    for (const m of liste) {
      const b = buchstabe(m.name);
      if (b !== letzter) {
        letzter = b; vorhanden.add(b);
        zeilen.push(h('tr', { class: 'buchstabe-zeile', id: `om-${b === '#' ? 'ziffer' : b}` }, h('th', { colspan: 5, scope: 'colgroup' }, b === '#' ? '0–9' : b)));
      }
      zeilen.push(zeile(m));
    }
    leere(tbody, zeilen);
    leere(leiste, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map((b) => h('button', {
      type: 'button', class: 'abc-knopf', disabled: !vorhanden.has(b), 'aria-label': `Marken mit ${b === '#' ? 'Ziffer' : b}`,
      onclick: () => {
        const ziel = tbody.querySelector(`#om-${b === '#' ? 'ziffer' : b}`);
        if (!ziel) return;
        rahmen.scrollIntoView({ block: 'nearest' });
        rahmen.scrollTo({ top: ziel.offsetTop - (rahmen.querySelector('thead')?.offsetHeight ?? 0) });
      },
    }, b)));
  };
  zeichne();
  leere(rahmen, h('table', { class: 'tabelle tabelle-marken' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Marke'), h('th', {}, 'A'), h('th', {}, 'Aufschlag €'), h('th', {}, 'bis €'), h('th', {}, ''))),
    tbody));
  const neuName = h('input', { type: 'text', placeholder: 'Neue Marke', 'aria-label': 'Neue Marke' });
  const neuWert = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: '€ oder A', 'aria-label': 'Aufschlag in Euro oder A für Absprache' });
  return [
    h('p', { class: 'erklaerung' }, 'Fester Aufschlag in Euro. Unter 10 € Grundpreis gibt es den halben Aufschlag. ', h('strong', {}, '„A“'), ' heißt Absprache: kein fester Aufschlag, Preis mit Google Lens prüfen.'),
    h('form', { class: 'zeile-neu', onsubmit: (e) => {
      e.preventDefault();
      const name = neuName.value.trim();
      const roh = neuWert.value.trim();
      const absprache = /^a$/i.test(roh);
      const von = zahl(roh);
      if (!name || (!absprache && !Number.isFinite(von))) { neuWert.classList.add('ungueltig'); return; }
      d.marken.push(absprache ? { id: neueId(d.marken, name), name, absprache: true } : { id: neueId(d.marken, name), name, absprache: false, aufschlag: { von } });
      speichern(); markenFilter = ''; neuZeichnen();
    } }, neuName, neuWert, h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('input', { type: 'search', class: 'suchfeld', placeholder: 'Marken filtern', value: markenFilter, oninput: (e) => { markenFilter = e.target.value; zeichne(); } }),
    leiste, rahmen,
  ];
}

// ---------- Material und Regeln ----------
function materialTab(d, speichern) {
  const r = d.regeln;
  return [
    h('h3', { class: 'zwischentitel' }, 'Materialaufschläge'),
    h('p', { class: 'erklaerung' }, 'Aufschlag in Euro bei 100 %. Bei weniger Anteil wird anteilig gerechnet: 50 % Seide gibt den halben Aufschlag.'),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Material'), h('th', {}, 'Aufschlag €'))),
      h('tbody', {}, d.materialien.map((m) => h('tr', {},
        h('th', { scope: 'row' }, m.name),
        h('td', {}, zahlFeld(m.aufschlag, (z) => { m.aufschlag = z; speichern(); }, { 'aria-label': `${m.name}: Aufschlag` }))))))),
    h('h3', { class: 'zwischentitel' }, 'Regeln'),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle' }, h('tbody', {},
      h('tr', {}, h('th', { scope: 'row' }, 'Voller Markenaufschlag ab Grundpreis (€)'),
        h('td', {}, zahlFeld(r.vollerMarkenaufschlagAb, (z) => { r.vollerMarkenaufschlagAb = z; speichern(); }, { 'aria-label': 'Voller Markenaufschlag ab' }))),
      h('tr', {}, h('th', { scope: 'row' }, 'Darunter Anteil vom Markenaufschlag (%)'),
        h('td', {}, zahlFeld(Math.round(r.halberFaktor * 100), (z) => { r.halberFaktor = Math.min(z, 100) / 100; speichern(); }, { 'aria-label': 'Anteil in Prozent' }))),
      h('tr', {}, h('th', { scope: 'row' }, 'Endpreis runden auf (€)'),
        h('td', {}, zahlFeld(r.rundung, (z) => { if (z > 0) { r.rundung = z; speichern(); } }, { 'aria-label': 'Rundung' })))))),
  ];
}

// ---------- Neuware ----------
function neuwareTab(d, speichern, neuZeichnen) {
  const np = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'Neupreis', 'aria-label': 'Neupreis' });
  const vk = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'Unser Preis', 'aria-label': 'Unser Preis' });
  return [
    h('p', { class: 'erklaerung' }, 'Neuware mit Etikett: etwa ein Drittel vom Neupreis. Steht der Neupreis hier in der Tabelle, gilt genau dieser Wert, sonst rechnet die App ein Drittel und rundet auf 0,50 € ab.'),
    h('form', { class: 'zeile-neu', onsubmit: (e) => {
      e.preventDefault();
      const a = zahl(np.value); const b = zahl(vk.value);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return;
      d.neuware = [...d.neuware.filter(([x]) => Math.abs(x - a) > 0.005), [a, b]].sort((x, y) => x[0] - y[0]);
      speichern(); neuZeichnen();
    } }, np, vk, h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('div', { class: 'tabelle-scroll ordner-tabelle' }, h('table', { class: 'tabelle' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Neupreis €'), h('th', {}, 'Unser Preis €'), h('th', {}, ''))),
      h('tbody', {}, d.neuware.map((paar) => h('tr', {},
        h('td', {}, zahlFeld(paar[0], (z) => { paar[0] = z; d.neuware.sort((x, y) => x[0] - y[0]); speichern(); }, { 'aria-label': 'Neupreis' })),
        h('td', {}, zahlFeld(paar[1], (z) => { paar[1] = z; speichern(); }, { 'aria-label': 'Unser Preis' })),
        h('td', {}, loeschKnopf(`Zeile ${komma(paar[0])} €`, () => { d.neuware = d.neuware.filter((x) => x !== paar); speichern(); neuZeichnen(); }))))))),
  ];
}
