// Preisliste (Ordner-Methode) pflegen: ansehen und als Entwurf ändern.
// Gültig ist die Datei data/preisliste.json (eine Liste für alle Filialen). Änderungen hier sind ein Entwurf
// auf diesem Gerät, bis die Datei auf dem Server ersetzt wird. Die Preisliste der neuen Methode bleibt unberührt.
//
// Jeder Bereich erklärt sich selbst (Carsten 29.11.2026): oben „Was du hier änderst“ und „So wirkt es auf den Preis“,
// beim Antippen einer Zeile ein Rechenbeispiel, das sich beim Tippen sofort mitändert, und „?“-Hilfen.
// Gerechnet wird immer mit berechneOrdnerPreis, also genau wie im Laden.
import { PREISLISTE, PREISLISTE_DATEI, ordnerDaten, ordnerVersion, ordnerWarnung } from './ordner-ansicht.js';
import { pruefePreisliste } from './preisliste-pruefung.js';
import { h, leere } from './dom.js';
import { slug, zahl } from './csv.js';
import { buchstabe } from './pricing.js';
import { download } from './store.js';
import { aendere as aendereNichtGefunden, gruppiere, ladeListe as ladeNichtGefunden, vorschlaege, wirdGefunden } from './nicht-gefunden.js';
import { anteilText, berechneOrdnerPreis, istDrittel, neuwareAnteil, neuwarePreis, spanne } from './ordner.js';

let tab = 'grund';
let bereich = 'teile';
let markenFilter = '';
const offeneOber = new Set(); // aufgeklappte Oberkategorien bleiben nach Änderungen offen
let entwurf = null;
let geaendert = false;

// Für die laufende Anzeige: Entwurf, gültige Fassung, Speichern
let d = null;
let orig = null;
let fid = null;
let statusBox = null;
let sicherungBox = null;

const key = (id) => `zms:ordner-entwurf:${id}`;
// Auf welcher Fassung der Preisliste der Entwurf beruht (Prüfsumme der Datei, wie speichern.php sie berechnet).
// Ein Entwurf ist eine vollständige Kopie der Liste. Hat inzwischen jemand anderes gespeichert, darf er die
// neuere Liste nicht still überschreiben (Prüfbericht 29.11.2026, Punkt 3).
const basisKey = (id) => `zms:ordner-entwurf-basis:${id}`;
let basis = null;
function ladeEntwurf(id) {
  try { return JSON.parse(localStorage.getItem(key(id)) ?? 'null'); } catch { return null; }
}
function ladeBasis(id) {
  try { return localStorage.getItem(basisKey(id)); } catch { return null; }
}
function sichere(id, daten) {
  try {
    if (daten) {
      localStorage.setItem(key(id), JSON.stringify(daten));
      if (basis) localStorage.setItem(basisKey(id), basis); else localStorage.removeItem(basisKey(id));
    } else {
      localStorage.removeItem(key(id));
      localStorage.removeItem(basisKey(id));
    }
  } catch { /* Speicher voll oder gesperrt */ }
}
/** Der Entwurf beruht auf einer älteren Fassung als der, die gerade gilt. */
function entwurfVeraltet() {
  const jetzt = ordnerVersion();
  return geaendert && !!basis && !!jetzt && basis !== jetzt;
}

const komma = (z) => (z == null ? '' : String(z).replace('.', ','));
const euro = (z) => `${Number(z).toFixed(2).replace('.', ',')} €`;
const euroKurz = (z) => `${Number.isInteger(z) ? z : Number(z).toFixed(2).replace('.', ',')} €`;

function speichern() {
  sichere(fid, d);
  geaendert = true;
  zeigeStatus();
  aktualisiereBeispiel();
}

// ---------- Bausteine ----------

/** Zahlenfeld: übernimmt beim Tippen, zeigt „vorher …“, wenn der Wert von der gültigen Liste abweicht. */
function zahlFeld(wert, setze, { label, leerErlaubt = false, placeholder, vorher } = {}) {
  const alt = h('span', { class: 'pflege-vorher' });
  const zeigeVorher = (jetzt) => {
    const anders = vorher !== undefined && (jetzt ?? null) !== (vorher ?? null);
    alt.textContent = anders ? `vorher ${vorher == null ? '–' : komma(vorher)}` : '';
    feld.classList.toggle('geaendert', anders);
  };
  const lies = (roh) => {
    if (!roh && leerErlaubt) return { ok: true, z: null };
    const z = zahl(roh);
    return { ok: Number.isFinite(z) && z >= 0, z };
  };
  const feld = h('input', {
    type: 'text', inputmode: 'decimal', class: 'zahl', value: komma(wert), 'aria-label': label, placeholder,
    oninput: (e) => {
      const { ok, z } = lies(e.target.value.trim());
      if (ok) { e.target.classList.remove('ungueltig'); setze(z); zeigeVorher(z); speichern(); }
    },
    onchange: (e) => e.target.classList.toggle('ungueltig', !lies(e.target.value.trim()).ok),
  });
  zeigeVorher(wert);
  return h('span', { class: 'zahl-zelle' }, feld, alt);
}

const haken = (wert, label, onchange) => h('label', { class: 'pflege-haken' },
  h('input', { type: 'checkbox', checked: !!wert, onchange: (e) => onchange(e.target.checked) }),
  h('span', { class: 'pflege-haken-text' }, label));

/** Löschen mit Rückfrage: erst „Löschen?“, zweites Tippen löscht. */
function loeschKnopf(name, onclick) {
  return h('button', { type: 'button', class: 'loeschen', 'aria-label': `${name} löschen`, title: 'Löschen', onclick: (e) => {
    const k = e.currentTarget;
    if (!k.dataset.bestaetigen) {
      k.dataset.bestaetigen = '1'; k.classList.add('nachfragen'); k.textContent = 'Löschen?';
      setTimeout(() => { if (k.isConnected) { delete k.dataset.bestaetigen; k.classList.remove('nachfragen'); k.textContent = '✕'; } }, 4000);
      return;
    }
    onclick();
  } }, '✕');
}

function neueId(liste, name) {
  let id = slug(name);
  while (liste.some((x) => x.id === id)) id += '-2';
  return id;
}

/** Aufklappbare Hilfe mit „?“ (gleicher Stil wie im Laden). */
const hilfe = (titel, ...inhalt) => h('details', { class: 'hilfe pflege-hilfe' }, h('summary', {}, titel), h('div', { class: 'pflege-hilfe-text' }, inhalt));

/** Kasten oben in jedem Bereich: was man ändert und wie es auf den Preis wirkt. */
const erklaerKasten = (was, wirkung) => h('div', { class: 'pflege-erklaerung' },
  h('p', {}, h('span', { class: 'pflege-marke', 'aria-hidden': 'true' }, '✏️'), h('span', {}, h('strong', {}, 'Was du hier änderst: '), was)),
  h('p', {}, h('span', { class: 'pflege-marke', 'aria-hidden': 'true' }, '💶'), h('span', {}, h('strong', {}, 'So wirkt es auf den Preis: '), wirkung)));

const tippHinweis = (text) => h('p', { class: 'pflege-tipp' }, h('span', { 'aria-hidden': 'true' }, '👆 '), text);

/** Rechnung als Zeilen: Posten links, Betrag rechts, unten der Preis im Laden. */
function rechnung(titel, auswahl) {
  const r = berechneOrdnerPreis(d, auswahl);
  return h('div', { class: 'pflege-rechnung' },
    titel && h('p', { class: 'pflege-rechnung-titel' }, titel),
    h('dl', {}, r.posten.map((p) => [h('dt', {}, p.label), h('dd', {}, p.wert)]),
      h('dt', { class: 'summe' }, 'Preis im Laden'), h('dd', { class: 'summe' }, spanne(r.von, r.bis, r.ab))),
    r.hinweise.length > 0 && h('p', { class: 'pflege-rechnung-hinweis' }, r.hinweise.join(' ')));
}

// Ein Rechenbeispiel direkt unter der angetippten Zeile
let offen = null; // { tr, td, inhalt }
function mitBeispiel(tr, spalten, inhalt) {
  const oeffne = () => {
    if (offen?.tr === tr && offen.zeile.isConnected) return;
    offen?.zeile.remove();
    const td = h('td', { colspan: spalten });
    const zeile = h('tr', { class: 'beispiel-zeile', 'aria-live': 'polite' }, td);
    tr.after(zeile);
    tr.classList.add('mit-beispiel');
    offen?.tr.classList.remove('mit-beispiel');
    offen = { tr, td, zeile, inhalt };
    aktualisiereBeispiel();
  };
  tr.addEventListener('focusin', oeffne);
  tr.addEventListener('click', oeffne);
  return tr;
}
function aktualisiereBeispiel() {
  if (offen?.zeile.isConnected) leere(offen.td, offen.inhalt());
}

// Beispiel-Kleidungsstücke und -Marke für die Rechenbeispiele (aus der Liste, nicht fest eingebaut)
function beispielTeile() {
  const normal = d.teile.filter((t) => t.bereich === 'teile' && !t.halbeMarke && t.bis == null && !t.ab);
  const bevorzugt = (namen, liste) => namen.map((n) => liste.find((t) => t.name === n)).find(Boolean);
  return {
    billig: bevorzugt(['Bluse, kurzarm', 'T-Shirt, basic'], normal) ?? normal.find((t) => t.von < d.regeln.vollerMarkenaufschlagAb) ?? normal[0],
    teuer: bevorzugt(['Hose/Jeans lang und 7/8'], normal) ?? normal.find((t) => t.von >= d.regeln.vollerMarkenaufschlagAb) ?? normal[0],
    strick: bevorzugt(['Strickjacke, -pullover, dick'], d.teile) ?? d.teile.find((t) => t.halbeMarke),
    mantel: bevorzugt(['Mantel, dick/Winter, Übergang'], normal) ?? normal.find((t) => t.von >= 20) ?? normal[0],
  };
}
function beispielMarke() {
  return d.marken.find((m) => m.name === "Marc O'Polo" && m.aufschlag) ?? d.marken.find((m) => m.aufschlag?.von >= 10) ?? d.marken.find((m) => m.aufschlag);
}

// ---------- Änderungen gegenüber der gültigen Liste ----------
function aenderungen() {
  const liste = [];
  const nachId = (xs) => new Map(xs.map((x) => [x.id, x]));
  const preisText = (t) => spanne(t.von, t.bis, t.ab);
  // Kleidungsstücke
  const at = nachId(orig.teile); const nt = nachId(d.teile);
  for (const t of d.teile) {
    const a = at.get(t.id);
    if (!a) { liste.push(`Neues Kleidungsstück: ${t.name} (${preisText(t)})`); continue; }
    if (a.name !== t.name) liste.push(`Umbenannt: ${a.name} → ${t.name}`);
    if (a.von !== t.von || (a.bis ?? null) !== (t.bis ?? null) || !!a.ab !== !!t.ab) liste.push(`Grundpreis ${t.name}: ${preisText(a)} → ${preisText(t)}`);
    if (!!a.halbeMarke !== !!t.halbeMarke) liste.push(`${t.name}: ${t.halbeMarke ? 'Marke zählt jetzt immer halb' : 'Marke zählt wieder normal'}`);
  }
  for (const a of orig.teile) if (!nt.has(a.id)) liste.push(`Gelöscht: ${a.name}`);
  // Marken
  const am = nachId(orig.marken); const nm = nachId(d.marken);
  const mText = (m) => (m.absprache ? 'A (Absprache)' : m.aufschlag ? spanne(m.aufschlag.von, m.aufschlag.bis, m.aufschlag.ab, '+') : '–');
  for (const m of d.marken) {
    const a = am.get(m.id);
    if (!a) { liste.push(`Neue Marke: ${m.name} (${mText(m)})`); continue; }
    if (a.name !== m.name) liste.push(`Marke umbenannt: ${a.name} → ${m.name}`);
    if (mText(a) !== mText(m)) liste.push(`Marke ${m.name}: ${mText(a)} → ${mText(m)}`);
  }
  for (const a of orig.marken) if (!nm.has(a.id)) liste.push(`Marke gelöscht: ${a.name}`);
  // Material
  for (const m of d.materialien) {
    const a = orig.materialien.find((x) => x.id === m.id);
    if (a && a.aufschlag !== m.aufschlag) liste.push(`Material ${m.name}: +${euroKurz(a.aufschlag)} → +${euroKurz(m.aufschlag)}`);
  }
  // Regeln und Stand
  const r = d.regeln; const ra = orig.regeln;
  if (r.vollerMarkenaufschlagAb !== ra.vollerMarkenaufschlagAb) liste.push(`Volle Marke ab Grundpreis: ${euroKurz(ra.vollerMarkenaufschlagAb)} → ${euroKurz(r.vollerMarkenaufschlagAb)}`);
  if (r.halberFaktor !== ra.halberFaktor) liste.push(`Darunter zählt die Marke: ${Math.round(ra.halberFaktor * 100)} % → ${Math.round(r.halberFaktor * 100)} %`);
  if (anteilText(d) !== anteilText(orig)) liste.push(`Neuware und Google Lens: ${anteilText(orig)} → ${anteilText(d)} vom Neupreis`);
  if (r.rundung !== ra.rundung) liste.push(`Runden auf: ${euro(ra.rundung)} → ${euro(r.rundung)}`);
  if ((d.stand ?? '') !== (orig.stand ?? '')) liste.push(`Stand der Preisliste: „${d.stand ?? ''}“`);
  // Oberkategorien
  const name = (id) => nt.get(id)?.name ?? at.get(id)?.name ?? id;
  for (const o of d.oberkategorien ?? []) {
    const a = orig.oberkategorien?.find((x) => x.id === o.id);
    if (!a) continue;
    if (a.name !== o.name) liste.push(`Oberkategorie umbenannt: ${a.name} → ${o.name}`);
    for (const id of o.teile) if (!a.teile.includes(id)) liste.push(`${o.name}: ${name(id)} hinzugefügt`);
    for (const id of a.teile) if (!o.teile.includes(id) && nt.has(id)) liste.push(`${o.name}: ${name(id)} entfernt`);
  }
  return liste;
}

function zeigeStatus() {
  zeigeStatusInhalt();
  for (const det of statusBox?.querySelectorAll('details') ?? []) if (zeigeStatus.offen?.has(det.querySelector('summary')?.textContent)) det.open = true;
}
// ---------- Speichern direkt auf dem Webspace (vorbereitet, Carsten 29.11.2026) ----------
// Liegt speichern.php mit eingerichtetem Passwort auf dem Webspace, meldet sie sich mit { aktiv: true, version }.
// Dann gibt es „Für alle Geräte speichern“: Der Webspace legt vor jedem Speichern eine Sicherung an.
// Auf GitHub Pages gibt es kein PHP, dann bleibt es beim Herunterladen und Ersetzen der Datei.
const SPEICHERN = 'speichern.php';
let server = null; // { version } wenn Speichern auf dem Webspace eingerichtet ist
let serverGeprueft = false;
async function pruefeServer() {
  if (serverGeprueft) return;
  serverGeprueft = true;
  try {
    const res = await fetch(`${SPEICHERN}?status`, { cache: 'no-store' });
    const j = res.ok && (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null;
    server = j?.aktiv ? { version: j.version } : null;
  } catch { server = null; }
  if (server) zeigeStatus();
}
async function speichereAufServer(passwort, meldung, knopf) {
  knopf.disabled = true;
  meldung.className = 'pflege-server-meldung';
  meldung.textContent = 'Wird gespeichert …';
  try {
    const res = await fetch(SPEICHERN, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      // Gesendet wird die Fassung, auf der der Entwurf beruht. Ist die Datei auf dem Server kaputt,
      // ist Reparieren erlaubt: Dann zählt die Fassung, die der Server gerade meldet.
      body: JSON.stringify({ passwort, version: (!ordnerWarnung() && basis) || server.version, preisliste: d }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) throw new Error(j.fehler ?? `Fehler ${res.status}`);
    server.version = j.version;
    await raeumeNichtGefundenAuf(d, passwort);
    sichere(fid, null); geaendert = false; entwurf = null; basis = null;
    meldung.className = 'pflege-server-meldung ok';
    meldung.textContent = `Gespeichert. Die bisherige Liste liegt als Sicherung „${j.sicherung}“ auf dem Webspace. Alle Geräte laden die neuen Preise innerhalb einer Minute. Die Seite lädt gleich neu.`;
    setTimeout(() => location.reload(), 3000);
  } catch (e) {
    meldung.className = 'pflege-server-meldung fehler-text';
    meldung.textContent = `Nicht gespeichert: ${e.message} Deine Änderungen bleiben als Entwurf auf diesem Gerät.`;
    knopf.disabled = false;
  }
}

const DOWNLOAD_KNOPF = 'Geänderte Preisliste herunterladen';
const SERVER_KNOPF = 'Für alle Geräte speichern';

function zeigeStatusInhalt() {
  if (!statusBox) return;
  // Aufgeklappte Hilfen bleiben beim Tippen offen
  zeigeStatus.offen = new Set([...statusBox.querySelectorAll('details[open] > summary')].map((x) => x.textContent));
  const liste = geaendert ? aenderungen() : [];
  if (geaendert && liste.length === 0) { sichere(fid, null); geaendert = false; }
  const herunterladen = () => download(PREISLISTE_DATEI, JSON.stringify(d, null, 2) + '\n', 'application/json');
  const schritte = hilfe('Wie gelten Änderungen für alle Geräte?',
    server
      ? h('ol', {},
        h('li', {}, 'Hier die Preise ändern. Das ist erst ein Entwurf, nur auf diesem Gerät.'),
        h('li', {}, 'Sobald es Änderungen gibt, erscheint oben der Knopf „', SERVER_KNOPF, '“. Ihn tippen und das Passwort eingeben.'),
        h('li', {}, 'Vor dem Speichern legt der Webspace automatisch eine Sicherung der bisherigen Liste an.'),
        h('li', {}, 'Danach laden alle Geräte die neuen Preise von selbst, spätestens nach einer Minute.'))
      : h('ol', {},
        h('li', {}, 'Hier die Preise ändern. Das ist erst ein Entwurf, nur auf diesem Gerät.'),
        h('li', {}, 'Sobald es Änderungen gibt, erscheint oben der Knopf „', DOWNLOAD_KNOPF, '“. Ihn tippen. Es entsteht die Datei ', h('code', {}, PREISLISTE_DATEI), '.'),
        h('li', {}, 'Die Datei ', h('code', {}, PREISLISTE), ' damit ersetzen (heute in GitHub) oder an Claude schicken.'),
        h('li', {}, 'Danach laden alle Geräte die neuen Preise von selbst, spätestens nach einer Minute.'),
        h('li', { class: 'leise' }, 'Nach dem Umzug auf den Webspace kann hier direkt für alle gespeichert werden.')));
  const sicherungKnoepfe = [
    h('button', { type: 'button', class: 'knopf knopf-leise', onclick: herunterladen }, 'Sicherung herunterladen'),
    sicherungKnopf()];
  if (!geaendert) {
    leere(statusBox, h('div', { class: 'pflege-status' },
      h('p', {}, h('strong', {}, 'Gültige Preisliste für alle Filialen. '), `${d.stand ?? 'Stand 03/2025'}.`),
      h('p', { class: 'leise' }, server
        ? `Sobald du etwas änderst, erscheint hier „${SERVER_KNOPF}“. Bis dahin ändert sich im Laden nichts.`
        : `Sobald du etwas änderst, erscheint hier „${DOWNLOAD_KNOPF}“. Bis dahin ändert sich im Laden nichts.`),
      schritte,
      h('div', { class: 'aktionen' }, sicherungKnoepfe)));
    return;
  }
  const verwerfen = h('button', { type: 'button', class: 'knopf knopf-leise', onclick: (e) => {
    const knopf = e.currentTarget;
    if (!knopf.dataset.bestaetigen) {
      knopf.dataset.bestaetigen = '1';
      knopf.textContent = 'Wirklich verwerfen? Nochmal tippen';
      setTimeout(() => { if (knopf.isConnected) { delete knopf.dataset.bestaetigen; knopf.textContent = 'Änderungen verwerfen'; } }, 5000);
      return;
    }
    sichere(fid, null); entwurf = null; basis = null; geaendert = false; neuZeichnenJetzt();
  } }, 'Änderungen verwerfen');
  const probleme = pruefePreisliste(d);
  const veraltet = entwurfVeraltet();
  const sperre = probleme.length > 0 || (server && veraltet);
  const problemBox = probleme.length > 0 && h('div', { class: 'pflege-sicherung-fehler', role: 'alert' },
    h('p', {}, h('strong', {}, 'So kann die Preisliste nicht gespeichert werden. '), 'Bitte zuerst diese Stellen korrigieren:'),
    h('ul', {}, probleme.map((t) => h('li', {}, t))));
  const veraltetBox = veraltet && h('div', { class: 'pflege-sicherung-fehler', role: 'alert' },
    h('p', {}, h('strong', {}, 'Achtung: Inzwischen hat jemand die Preisliste geändert. '),
      'Dein Entwurf beruht auf einer älteren Fassung. Würdest du ihn speichern, wären die neueren Änderungen wieder weg.',
      server ? ' Deshalb ist Speichern gesperrt.' : ''),
    h('ol', {},
      h('li', {}, `„${DOWNLOAD_KNOPF}“ tippen, damit deine Änderungen nicht verloren gehen.`),
      h('li', {}, '„Änderungen verwerfen“ tippen. Dann siehst du die neue, gültige Liste.'),
      h('li', {}, 'Deine Änderungen dort noch einmal machen. Die heruntergeladene Datei hilft beim Nachsehen.')),
    h('p', { class: 'leise' }, 'Unter „Änderungen ansehen“ stehen jetzt auch die Änderungen der anderen Person, weil dein Entwurf sie noch nicht kennt.'));
  let hauptteil;
  if (server) {
    const pw = h('input', { type: 'password', autocomplete: 'current-password', 'aria-label': 'Passwort' });
    const meldung = h('p', { class: 'pflege-server-meldung', role: 'status', 'aria-live': 'polite' });
    const knopf = h('button', { type: 'submit', class: 'knopf knopf-haupt', disabled: sperre }, SERVER_KNOPF);
    hauptteil = [h('form', { class: 'pflege-server', onsubmit: (e) => {
      e.preventDefault();
      if (sperre) return;
      if (!pw.value) { pw.classList.add('ungueltig'); pw.focus(); return; }
      speichereAufServer(pw.value, meldung, knopf);
    } },
    h('div', { class: 'pflege-neu-felder' }, h('label', { class: 'pflege-feld' }, h('span', {}, 'Passwort zum Speichern'), pw), knopf),
    meldung),
    h('div', { class: 'aktionen' }, verwerfen, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: herunterladen, disabled: probleme.length > 0 }, DOWNLOAD_KNOPF), sicherungKnopf())];
  } else {
    hauptteil = h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: herunterladen, disabled: probleme.length > 0 }, DOWNLOAD_KNOPF), verwerfen, sicherungKnopf());
  }
  leere(statusBox, h('div', { class: 'hinweisband entwurf-hinweis', role: 'status' },
    h('p', {}, h('strong', {}, `Entwurf mit ${liste.length === 1 ? 'einer Änderung' : `${liste.length} Änderungen`}, nur auf diesem Gerät. `),
      server ? 'Im Laden gelten weiter die bisherigen Preise, bis du für alle Geräte speicherst.' : 'Im Laden gelten weiter die bisherigen Preise, bis die Datei ersetzt ist.'),
    h('details', { class: 'pflege-liste-aenderungen' }, h('summary', {}, 'Änderungen ansehen'),
      h('ul', {}, liste.slice(0, 60).map((t) => h('li', {}, t)), liste.length > 60 && h('li', {}, `… und ${liste.length - 60} weitere`))),
    schritte, problemBox, veraltetBox, hauptteil));
}

let neuZeichnenJetzt = () => {};

// ---------- Oberkategorien wählen (beliebig viele, Carsten 29.11.2026) ----------
/** Auswahlfelder mit ✕ und „+ weitere Oberkategorie“. slots: Liste von Oberkategorie-Ids ('' = noch leer). */
function oberWahl(slots, setze) {
  const el = h('div', { class: 'ober-wahl' });
  const alle = [...(d.oberkategorien ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const zeichne = () => {
    const fertig = () => setze(slots.filter(Boolean));
    leere(el,
      slots.map((id, i) => h('div', { class: 'ober-wahl-zeile' },
        h('select', { 'aria-label': `${i + 1}. Oberkategorie`, onchange: (e) => { slots[i] = e.target.value; fertig(); zeichne(); } },
          h('option', { value: '', selected: !id }, 'bitte wählen …'),
          alle.filter((o) => o.id === id || !slots.includes(o.id)).map((o) => h('option', { value: o.id, selected: o.id === id }, o.name))),
        h('button', { type: 'button', class: 'chip-weg', 'aria-label': 'Diese Oberkategorie entfernen', title: 'Entfernen',
          onclick: () => { slots.splice(i, 1); fertig(); zeichne(); } }, '✕'))),
      slots.length < alle.length
        ? h('button', { type: 'button', class: 'ober-plus', onclick: () => { slots.push(''); zeichne(); el.querySelector('.ober-wahl-zeile:last-of-type select')?.focus(); } },
          h('span', { class: 'ober-plus-zeichen', 'aria-hidden': 'true' }, '+'), slots.length ? 'weitere Oberkategorie' : 'Oberkategorie wählen')
        : h('p', { class: 'leise' }, 'Alle Oberkategorien sind gewählt.'));
  };
  zeichne();
  return el;
}
/** Oberkategorien eines Kleidungsstücks im Entwurf setzen. */
function setzeOber(teilId, ids) {
  for (const o of d.oberkategorien ?? []) {
    const drin = o.teile.includes(teilId);
    if (ids.includes(o.id) && !drin) o.teile.push(teilId);
    if (!ids.includes(o.id) && drin) o.teile = o.teile.filter((x) => x !== teilId);
  }
}

// ---------- Sicherung wiederherstellen (Carsten 29.11.2026) ----------
// Eine früher heruntergeladene preisliste.json zurückholen. Die App kann die gültige Datei nicht selbst
// überschreiben: Die Sicherung wird erst nach deutlicher Rückfrage zum Entwurf, danach wie jede Änderung
// herunterladen und die Datei ersetzen.
function sicherungKnopf() {
  return h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => {
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => {
      const datei = wahl.files?.[0];
      wahl.remove();
      if (datei) pruefeSicherung(datei);
    } });
    document.body.append(wahl);
    wahl.click();
  } }, 'Preisliste aus Sicherung wiederherstellen …');
}

async function pruefeSicherung(datei) {
  let neu = null;
  try { neu = JSON.parse(await datei.text()); } catch { neu = null; }
  const probleme = pruefePreisliste(neu);
  if (probleme.length) {
    leere(sicherungBox, h('div', { class: 'pflege-sicherung-fehler', role: 'alert' },
      h('p', {}, h('strong', {}, 'Diese Datei ist keine vollständige Preisliste. '), `„${datei.name}“ wurde nicht verwendet, es hat sich nichts geändert.`),
      neu && typeof neu === 'object' && h('ul', {}, probleme.map((t) => h('li', {}, t))),
      h('p', { class: 'leise' }, `Eine Sicherung ist eine Datei wie „${PREISLISTE_DATEI}“, die vorher hier mit „Sicherung herunterladen“ oder „${DOWNLOAD_KNOPF}“ gespeichert wurde.`),
      h('div', { class: 'aktionen' }, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => leere(sicherungBox) }, 'Schließen'))));
    sicherungBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  // Unterschiede zur gültigen Liste zählen (mit der Sicherung als „Entwurf“ gerechnet)
  const vorher = d;
  d = neu;
  const unterschiede = aenderungen();
  d = vorher;
  const eigenerEntwurf = geaendert;
  const verstanden = h('input', { type: 'checkbox', onchange: () => { ersetzen.disabled = !verstanden.checked; } });
  const ersetzen = h('button', { type: 'button', class: 'knopf knopf-gefahr', disabled: true, onclick: () => {
    // Bewusstes Ersetzen der gültigen Liste: Der Entwurf beruht auf der Fassung, die gerade gilt.
    entwurf = neu; geaendert = true; basis = ordnerVersion();
    sichere(fid, neu);
    leere(sicherungBox);
    neuZeichnenJetzt();
    const box = document.querySelector('.pflege-statusbox');
    box?.querySelector('.pflege-liste-aenderungen')?.setAttribute('open', '');
    box?.querySelector('.pflege-hilfe')?.setAttribute('open', '');
    box?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } }, 'Ja, Preisliste wiederherstellen');
  leere(sicherungBox, h('div', { class: 'pflege-sicherung-frage', role: 'alertdialog', 'aria-labelledby': 'sicherung-titel' },
    h('p', { class: 'pflege-sicherung-titel', id: 'sicherung-titel' }, '⚠️ Preisliste wirklich aus der Sicherung wiederherstellen?'),
    h('p', {}, 'Die Sicherung ', h('strong', {}, `„${datei.name}“`), ` (${neu.stand ?? 'ohne Stand'}) mit ${neu.teile.length} Kleidungsstücken und ${neu.marken.length} Marken überspielt die komplette Preisliste: Grundpreise, Marken, Material, Oberkategorien, Regeln und Neuware.`),
    h('p', {}, unterschiede.length === 0
      ? 'Sie ist genau gleich wie die gültige Preisliste. Es würde sich nichts ändern.'
      : [h('strong', {}, `${unterschiede.length === 1 ? 'Eine Stelle ist' : `${unterschiede.length} Stellen sind`} anders als in der gültigen Preisliste.`)]),
    unterschiede.length > 0 && h('details', { class: 'pflege-liste-aenderungen' }, h('summary', {}, 'Unterschiede ansehen'),
      h('ul', {}, unterschiede.slice(0, 60).map((t) => h('li', {}, t)), unterschiede.length > 60 && h('li', {}, `… und ${unterschiede.length - 60} weitere`))),
    eigenerEntwurf && h('p', {}, h('strong', {}, 'Achtung: '), 'Deine bisherigen Änderungen auf diesem Gerät gehen dabei verloren.'),
    h('p', { class: 'leise' }, server
      ? `So geht es weiter: Die Sicherung wird zuerst ein Entwurf auf diesem Gerät. Für alle Geräte gilt sie, sobald du danach „${SERVER_KNOPF}“ tippst.`
      : ['So geht es weiter: Die Sicherung wird zuerst ein Entwurf auf diesem Gerät. Für alle Geräte gilt sie erst, wenn du danach „', DOWNLOAD_KNOPF, '“ tippst und die Datei ', h('code', {}, PREISLISTE), ' damit ersetzt.']),
    h('label', { class: 'pflege-sicherung-ok' }, verstanden, h('span', {}, 'Ich habe verstanden, dass alle vorhandenen Preise durch die Preise aus der Sicherung ersetzt werden.')),
    h('div', { class: 'aktionen' }, ersetzen,
      h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => leere(sicherungBox) }, 'Abbrechen, nichts ändern'))));
  sicherungBox.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

const TABS = [
  { id: 'grund', icon: '🏷️', name: 'Grundpreise', unter: 'Preis je Kleidungsstück' },
  { id: 'marken', icon: '⭐', name: 'Marken', unter: 'Aufschlag je Marke' },
  { id: 'material', icon: '🧶', name: 'Material', unter: 'Aufschlag für Seide & Co.' },
  { id: 'ober', icon: '🗂️', name: 'Oberkategorien', unter: 'Wo man was findet' },
  { id: 'regeln', icon: '⚙️', name: 'Regeln', unter: 'Halbe Marke, Runden' },
  { id: 'neuware', icon: '🆕', name: 'Neuware & Lens', unter: 'Anteil vom Neupreis' },
  { id: 'nichtgefunden', icon: '🔎', name: 'Nicht gefunden', unter: 'Gesucht, aber fehlt' },
];

/**
 * Zeigt die Preisliste der Ordner-Methode zum Pflegen.
 * umgebung: { filialeId, filialeName, daten (gültige Ordnerdaten), schliessen }
 */
export function zeigeOrdnerAdmin(app, umgebung) {
  const { filialeId, schliessen } = umgebung;
  // Immer die zuletzt geladene Liste nehmen (sie kann sich seit dem Öffnen geändert haben).
  const daten = ordnerDaten() ?? umgebung.daten;
  pruefeServer();
  const neuZeichnen = () => zeigeOrdnerAdmin(app, umgebung);
  neuZeichnenJetzt = neuZeichnen;
  if (!daten) {
    leere(app, h('div', { class: 'admin' }, h('p', { class: 'fehler' }, 'Die Preisliste konnte nicht geladen werden.')));
    return;
  }
  if (!entwurf) {
    const gespeichert = ladeEntwurf(filialeId);
    geaendert = !!gespeichert;
    entwurf = gespeichert ?? structuredClone(daten);
    // Ältere Entwürfe ohne gemerkte Fassung gelten als Entwurf der aktuellen Liste.
    basis = gespeichert ? (ladeBasis(filialeId) ?? ordnerVersion()) : ordnerVersion();
  }
  if (!TABS.some((t) => t.id === tab)) tab = 'grund';
  d = entwurf; orig = daten; fid = filialeId; offen = null;
  const fertig = () => { if (!geaendert) entwurf = null; schliessen(); };

  statusBox = h('div', { class: 'pflege-statusbox' });
  sicherungBox = h('div', { class: 'pflege-sicherung', 'aria-live': 'polite' });
  zeigeStatus();

  const inhalt = { grund: teileTab, marken: markenTab, material: materialTab, ober: oberTab, regeln: regelnTab, neuware: neuwareTab, nichtgefunden: nichtGefundenTab }[tab](neuZeichnen);

  const teilFormel = (icon, name, ziel) => h('button', { type: 'button', class: `pflege-formel-teil${tab === ziel ? ' aktiv' : ''}`, onclick: () => { tab = ziel; neuZeichnen(); } },
    h('span', { 'aria-hidden': 'true' }, icon), name);

  leere(app, h('div', { class: 'admin pflege' },
    h('div', { class: 'admin-kopf' },
      // Carsten 29.11.2026: Hinweis für die Testphase, bis der Bereich auf dem Webspace geschützt ist.
      h('div', { class: 'admin-titel' }, h('h2', {}, 'Preisliste'),
        h('p', { class: 'admin-schutz-hinweis' }, h('span', { 'aria-hidden': 'true' }, '🔒 '), 'Dieser Bereich ist später passwortgeschützt.')),
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: fertig }, 'Fertig')),
    h('div', { class: 'pflege-formel' },
      h('p', { class: 'pflege-formel-titel' }, 'So rechnet die App jeden Preis:'),
      h('div', { class: 'pflege-formel-zeile' },
        teilFormel('🏷️', 'Grundpreis', 'grund'), h('span', { class: 'pflege-op' }, '+'),
        teilFormel('⭐', 'Marke', 'marken'), h('span', { class: 'pflege-op' }, '+'),
        teilFormel('🧶', 'Material', 'material'), h('span', { class: 'pflege-op' }, '='),
        h('span', { class: 'pflege-formel-ergebnis' }, 'Preis im Laden')),
      h('p', { class: 'pflege-formel-unter' }, `Am Ende wird auf ${euro(d.regeln.rundung ?? 0.5)} gerundet. Tippe auf einen Teil der Rechnung, um ihn zu ändern.`)),
    statusBox,
    sicherungBox,
    h('div', { class: 'pflege-tabs', role: 'tablist', 'aria-label': 'Bereiche der Preisliste' }, TABS.map((t) =>
      h('button', { type: 'button', role: 'tab', class: `pflege-tab${tab === t.id ? ' aktiv' : ''}`, 'aria-selected': String(tab === t.id),
        onclick: () => { tab = t.id; neuZeichnen(); } },
      h('span', { class: 'pflege-tab-icon', 'aria-hidden': 'true' }, t.icon),
      h('span', { class: 'pflege-tab-name' }, t.name),
      h('span', { class: 'pflege-tab-unter' }, t.unter)))),
    h('div', { class: 'tab-inhalt pflege-inhalt', role: 'tabpanel' }, inhalt)));
}

// ---------- Grundpreise ----------
function teileTab(neuZeichnen) {
  const marke = beispielMarke();
  const at = new Map(orig.teile.map((t) => [t.id, t]));
  const liste = d.teile.filter((t) => t.bereich === bereich)
    .sort((a, b) => (bereich === 'teile' ? a.name.localeCompare(b.name, 'de') : 0));
  const SP = 6;
  const zeilen = [];
  let letzter = null;
  for (const t of liste) {
    const b = bereich === 'teile' ? buchstabe(t.name) : null;
    if (b && b !== letzter) {
      letzter = b;
      zeilen.push(h('tr', { class: 'buchstabe-zeile' }, h('th', { colspan: SP, scope: 'colgroup' }, b)));
    }
    const a = at.get(t.id);
    const beispiel = () => [
      bereich === 'teile' && d.oberkategorien?.length && h('div', { class: 'pflege-ober-teil' },
        h('p', { class: 'pflege-rechnung-titel' }, `Im Laden zu finden unter:`),
        oberWahl((d.oberkategorien ?? []).filter((o) => o.teile.includes(t.id)).map((o) => o.id), (ids) => { setzeOber(t.id, ids); sichere(fid, d); geaendert = true; zeigeStatus(); }),
        h('p', { class: 'leise' }, 'Mit „+“ kannst du es in so vielen Oberkategorien zeigen, wie du möchtest.')),
      h('p', { class: 'pflege-rechnung-titel' }, `So rechnet die App mit „${t.name}“:`),
      h('div', { class: 'pflege-rechnungen' },
        rechnung('Ohne Marke, ohne besonderes Material', { teil: t }),
        marke && rechnung(`Mit der Marke ${marke.name} (+${euroKurz(marke.aufschlag.von)})`, { teil: t, marke })),
      t.halbeMarke && h('p', { class: 'pflege-rechnung-hinweis' }, '„½ Marke“ ist angehakt: Die Marke zählt hier immer nur halb, egal wie hoch der Grundpreis ist.'),
      !t.halbeMarke && t.von < d.regeln.vollerMarkenaufschlagAb && h('p', { class: 'pflege-rechnung-hinweis' },
        `Der Grundpreis liegt unter ${euroKurz(d.regeln.vollerMarkenaufschlagAb)}, deshalb zählt die Marke nur halb. Ab ${euroKurz(d.regeln.vollerMarkenaufschlagAb)} zählt sie voll.`),
    ];
    zeilen.push(mitBeispiel(h('tr', { class: 'pflege-zeile' },
      h('td', { class: 'zelle-name', 'data-label': 'Kleidungsstück' }, h('input', { type: 'text', value: t.name, 'aria-label': 'Name', oninput: (e) => { const n = e.target.value.trim(); if (n) { t.name = n; speichern(); } } })),
      h('td', { 'data-label': 'Preis €' }, zahlFeld(t.von, (z) => { t.von = z; }, { label: `${t.name}: Grundpreis`, vorher: a?.von })),
      h('td', { 'data-label': 'bis €' }, zahlFeld(t.bis, (z) => { if (z == null || z <= t.von) delete t.bis; else t.bis = z; }, { label: `${t.name}: bis`, leerErlaubt: true, placeholder: '–', vorher: a ? (a.bis ?? null) : undefined })),
      h('td', { class: 'mitte', 'data-label': 'ab' }, haken(t.ab, 'ab', (v) => { if (v) t.ab = true; else delete t.ab; speichern(); })),
      h('td', { class: 'mitte', 'data-label': '½ Marke' }, haken(t.halbeMarke, '½', (v) => { if (v) t.halbeMarke = true; else delete t.halbeMarke; speichern(); })),
      h('td', { class: 'zelle-loeschen' }, loeschKnopf(t.name, () => {
        d.teile = d.teile.filter((x) => x !== t);
        for (const o of d.oberkategorien ?? []) o.teile = o.teile.filter((id) => id !== t.id);
        speichern(); neuZeichnen();
      }))), SP, beispiel));
  }

  const neuName = h('input', { type: 'text', id: 'neu-teil-name', placeholder: 'z. B. Poncho', autocomplete: 'off' });
  const neuPreis = h('input', { type: 'text', id: 'neu-teil-preis', inputmode: 'decimal', class: 'zahl', placeholder: '0,00' });
  if (vorbelegung?.art === 'teil') { neuName.value = vorbelegung.name; vorbelegung = null; setTimeout(() => { neuPreis.scrollIntoView({ block: 'center' }); neuPreis.focus(); }, 0); }
  const neuOberIds = [''];
  const neuOber = bereich === 'teile' && d.oberkategorien?.length ? oberWahl(neuOberIds, () => {}) : null;
  const bereichName = (b) => (b.id === 'teile' ? 'Kleidung A–Z' : b.name);

  return [
    erklaerKasten(
      ['Den ', h('strong', {}, 'Grundpreis'), ' jedes Kleidungsstücks, so wie er im Ordner steht. Hier kannst du auch Kleidungsstücke umbenennen, neu anlegen oder löschen.'],
      ['Der Grundpreis ist der Anfang jeder Rechnung. Marke und Material kommen obendrauf. Wird der Grundpreis 1 € teurer, wird auch der Preis im Laden 1 € teurer.']),
    hilfe('Was bedeuten die Spalten?',
      h('dl', { class: 'pflege-begriffe' },
        h('dt', {}, 'Grundpreis €'), h('dd', {}, 'Preis ohne Marke und ohne besonderes Material.'),
        h('dt', {}, 'bis € (Spanne)'), h('dd', {}, 'Nur ausfüllen, wenn im Ordner eine Spanne steht, z. B. 9–10 €. Im Laden steht dann „9,00 – 10,00 €“, den genauen Preis wählt ihr nach Zustand. Leer lassen, wenn es einen festen Preis gibt.'),
        h('dt', {}, '„ab“-Preis'), h('dd', {}, 'Anhaken, wenn im Ordner „ab“ steht. Im Laden steht dann „ab 6,00 €“.'),
        h('dt', {}, 'Marke immer halb (½)'), h('dd', {}, `Anhaken bei Strick und Sweat: Dann zählt die Marke immer nur halb, auch wenn der Grundpreis ${euroKurz(d.regeln.vollerMarkenaufschlagAb)} oder mehr ist.`),
        h('dt', {}, '✕'), h('dd', {}, 'Löscht das Kleidungsstück. Zur Sicherheit fragt die App einmal nach.'))),
    h('div', { class: 'segmente pflege-bereiche', role: 'group', 'aria-label': 'Welche Liste' }, d.bereiche.map((b) => h('button', {
      type: 'button', class: `segment-knopf${bereich === b.id ? ' aktiv' : ''}`, 'aria-pressed': String(bereich === b.id),
      onclick: () => { bereich = b.id; neuZeichnen(); },
    }, bereichName(b)))),
    h('form', { class: 'pflege-neu', onsubmit: (e) => {
      e.preventDefault();
      const name = neuName.value.trim();
      const von = zahl(neuPreis.value);
      neuName.classList.toggle('ungueltig', !name);
      neuPreis.classList.toggle('ungueltig', !Number.isFinite(von));
      if (!name || !Number.isFinite(von)) return;
      const id = neueId(d.teile, name);
      d.teile.push({ id, name, bereich, von });
      if (neuOber) setzeOber(id, neuOberIds.filter(Boolean));
      speichern(); neuZeichnen();
    } },
    h('p', { class: 'pflege-neu-titel' }, `Neues Kleidungsstück in „${bereichName(d.bereiche.find((b) => b.id === bereich) ?? { id: 'teile' })}“`),
    h('div', { class: 'pflege-neu-felder' },
      h('label', { class: 'pflege-feld breit' }, h('span', {}, 'Name'), neuName),
      h('label', { class: 'pflege-feld' }, h('span', {}, 'Grundpreis €'), neuPreis),
      neuOber && h('div', { class: 'pflege-feld pflege-feld-ober' }, h('span', {}, 'Oberkategorie'), neuOber),
      h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    neuOber && h('p', { class: 'leise' }, 'Die Oberkategorie bestimmt, wo man das Kleidungsstück im Laden findet. Mit „+“ kann es in mehreren stehen. Unter „Alle Kleidungsstücke A–Z“ steht es immer.')),
    tippHinweis('Tippe auf ein Kleidungsstück: Darunter kannst du seine Oberkategorien ändern und siehst ein Rechenbeispiel, das sich beim Ändern sofort mitändert.'),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle tabelle-marken pflege-tabelle' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Kleidungsstück'), h('th', {}, 'Grundpreis €'), h('th', {}, 'bis €'), h('th', {}, 'ab'), h('th', {}, '½ Marke'), h('th', {}, h('span', { class: 'sr' }, 'Löschen')))),
      h('tbody', {}, zeilen))),
  ];
}

// ---------- Marken ----------
function markenTab(neuZeichnen) {
  const SP = 5;
  const am = new Map(orig.marken.map((m) => [m.id, m]));
  const { billig, teuer, strick } = beispielTeile();
  const tbody = h('tbody');
  const rahmen = h('div', { class: 'tabelle-scroll' });
  const leiste = h('div', { class: 'abc abc-admin', role: 'group', 'aria-label': 'Zu Buchstabe springen' });
  const beispielFuer = (m) => () => {
    if (m.absprache) {
      return [h('p', { class: 'pflege-rechnung-titel' }, `${m.name} steht auf „A“ (Absprache):`),
        h('p', {}, 'Die App rechnet keinen Markenaufschlag. Im Laden erscheint der Hinweis, den Preis mit Google Lens zu prüfen und abzusprechen.'),
        h('div', { class: 'pflege-rechnungen' }, rechnung(null, { teil: teuer, marke: m }))];
    }
    const zeile = (t) => {
      if (!t) return null;
      const r = berechneOrdnerPreis(d, { teil: t, marke: m });
      const mp = r.posten.find((p) => p.art === 'marke');
      const halb = t.halbeMarke || t.von < d.regeln.vollerMarkenaufschlagAb;
      return h('li', {}, h('span', {}, t.name), h('span', { class: 'pflege-kette' },
        `${euroKurz(t.von)} ${mp?.wert ?? '+0 €'}${halb ? ' (halb)' : ''} = `, h('strong', {}, spanne(r.von, r.bis, r.ab))));
    };
    return [h('p', { class: 'pflege-rechnung-titel' }, `So rechnet die App mit ${m.name}:`),
      h('ul', { class: 'pflege-beispiele' }, zeile(billig), zeile(teuer), zeile(strick)),
      h('p', { class: 'pflege-rechnung-hinweis' },
        `Unter ${euroKurz(d.regeln.vollerMarkenaufschlagAb)} Grundpreis zählt die Marke halb, ab ${euroKurz(d.regeln.vollerMarkenaufschlagAb)} voll. Bei Strick und Sweat immer halb.`)];
  };
  const zeile = (m) => {
    const a = am.get(m.id);
    const setze = (feld, z) => {
      m.aufschlag = { ...(m.aufschlag ?? { von: 0 }) };
      if (feld === 'bis' && (z == null || z <= m.aufschlag.von)) delete m.aufschlag.bis; else m.aufschlag[feld] = z;
    };
    const tr = mitBeispiel(h('tr', { class: 'pflege-zeile' },
      h('td', { class: 'zelle-name', 'data-label': 'Marke' }, h('input', { type: 'text', value: m.name, 'aria-label': 'Markenname', oninput: (e) => { const n = e.target.value.trim(); if (n) { m.name = n; speichern(); } } })),
      h('td', { class: 'mitte', 'data-label': 'Absprache' }, haken(m.absprache, 'A', (v) => {
        m.absprache = v;
        if (v) delete m.aufschlag; else m.aufschlag = m.aufschlag ?? { von: 0 };
        speichern();
        const neu = zeile(m); tr.replaceWith(neu); offen?.zeile.remove(); offen = null; neu.click();
      })),
      h('td', { 'data-label': 'Aufschlag €' }, m.absprache ? h('span', { class: 'leise' }, 'Absprache') : zahlFeld(m.aufschlag?.von, (z) => setze('von', z), { label: `${m.name}: Aufschlag`, vorher: a ? (a.aufschlag?.von ?? null) : undefined })),
      h('td', { 'data-label': m.absprache ? null : 'bis €' }, m.absprache ? '' : zahlFeld(m.aufschlag?.bis, (z) => setze('bis', z), { label: `${m.name}: bis`, leerErlaubt: true, placeholder: '–', vorher: a ? (a.aufschlag?.bis ?? null) : undefined })),
      h('td', { class: 'zelle-loeschen' }, loeschKnopf(m.name, () => { d.marken = d.marken.filter((x) => x !== m); speichern(); zeichne(); }))), SP, beispielFuer(m));
    return tr;
  };
  const zeichne = () => {
    offen = null;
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
        zeilen.push(h('tr', { class: 'buchstabe-zeile', id: `om-${b === '#' ? 'ziffer' : b}` }, h('th', { colspan: SP, scope: 'colgroup' }, b === '#' ? '0–9' : b)));
      }
      zeilen.push(zeile(m));
    }
    if (!liste.length) zeilen.push(h('tr', {}, h('td', { colspan: SP, class: 'leise' }, `Keine Marke mit „${markenFilter}“. Du kannst sie oben neu anlegen.`)));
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
  leere(rahmen, h('table', { class: 'tabelle tabelle-marken pflege-tabelle' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Marke'), h('th', {}, 'A'), h('th', {}, 'Aufschlag €'), h('th', {}, 'bis €'), h('th', {}, h('span', { class: 'sr' }, 'Löschen')))),
    tbody));
  const neuName = h('input', { type: 'text', placeholder: 'z. B. Armedangels', autocomplete: 'off' });
  const neuWert = h('input', { type: 'text', class: 'zahl', placeholder: '€ oder A', autocomplete: 'off' });
  // Aus „Nicht gefunden“: Name schon eingetragen, der Aufschlag fehlt noch.
  if (vorbelegung?.art === 'marke') { neuName.value = vorbelegung.name; vorbelegung = null; setTimeout(() => { neuWert.scrollIntoView({ block: 'center' }); neuWert.focus(); }, 0); }
  return [
    erklaerKasten(
      ['Den ', h('strong', {}, 'festen Aufschlag in Euro'), ' für jede Marke. Oder „A“ für Absprache.'],
      [`Der Aufschlag kommt auf den Grundpreis drauf. Ab ${euroKurz(d.regeln.vollerMarkenaufschlagAb)} Grundpreis voll, darunter halb. Bei Strick und Sweat immer halb. Marken, die nicht in der Liste stehen, kosten nichts extra.`]),
    hilfe('Was bedeuten die Spalten?',
      h('dl', { class: 'pflege-begriffe' },
        h('dt', {}, 'A (Absprache)'), h('dd', {}, 'Anhaken bei teuren oder schwer einschätzbaren Marken. Die App rechnet dann keinen Aufschlag und bittet im Laden, den Preis mit Google Lens zu prüfen.'),
        h('dt', {}, 'Aufschlag €'), h('dd', {}, 'Betrag in Euro, der bei vollem Aufschlag dazukommt.'),
        h('dt', {}, 'bis € (Spanne)'), h('dd', {}, 'Nur ausfüllen, wenn im Ordner eine Spanne steht, z. B. 10–15 €.'),
        h('dt', {}, '✕'), h('dd', {}, 'Löscht die Marke. Danach kostet sie nichts mehr extra.'))),
    h('form', { class: 'pflege-neu', onsubmit: (e) => {
      e.preventDefault();
      const name = neuName.value.trim();
      const roh = neuWert.value.trim();
      const absprache = /^a$/i.test(roh);
      const von = zahl(roh);
      neuName.classList.toggle('ungueltig', !name);
      neuWert.classList.toggle('ungueltig', !absprache && !Number.isFinite(von));
      if (!name || (!absprache && !Number.isFinite(von))) return;
      const doppelt = d.marken.find((m) => m.name.toLowerCase() === name.toLowerCase());
      if (doppelt) { markenFilter = doppelt.name; zeichne(); return; }
      d.marken.push(absprache ? { id: neueId(d.marken, name), name, absprache: true } : { id: neueId(d.marken, name), name, absprache: false, aufschlag: { von } });
      speichern(); markenFilter = name; neuZeichnen();
    } },
    h('p', { class: 'pflege-neu-titel' }, 'Neue Marke'),
    h('div', { class: 'pflege-neu-felder' },
      h('label', { class: 'pflege-feld breit' }, h('span', {}, 'Name der Marke'), neuName),
      h('label', { class: 'pflege-feld' }, h('span', {}, 'Aufschlag € oder A'), neuWert),
      h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('p', { class: 'leise' }, 'Gibt es die Marke schon, zeigt die App sie dir in der Liste, statt sie doppelt anzulegen.')),
    h('input', { type: 'search', class: 'suchfeld', placeholder: 'Marke suchen', 'aria-label': 'Marke suchen', value: markenFilter, oninput: (e) => { markenFilter = e.target.value; zeichne(); } }),
    tippHinweis('Tippe auf eine Marke: Darunter siehst du, was sie bei einem günstigen, einem teureren und einem Strick-Teil ausmacht.'),
    leiste, rahmen,
  ];
}

// ---------- Material ----------
function materialTab() {
  const { mantel } = beispielTeile();
  const SP = 2;
  return [
    erklaerKasten(
      ['Den ', h('strong', {}, 'Aufschlag in Euro'), ' für hochwertige Materialien wie Seide oder Cashmere. Der Betrag gilt für 100 %.'],
      ['Steht weniger auf dem Etikett, rechnet die App anteilig: 50 % Seide gibt den halben Aufschlag. Alle anderen Materialien kosten nichts extra.']),
    hilfe('Ein Beispiel zum Mitrechnen',
      h('p', {}, `Seide hat einen Aufschlag von ${euroKurz(d.materialien.find((m) => m.id === 'seide')?.aufschlag ?? 10)}. Ein Kleidungsstück mit 50 % Seide bekommt die Hälfte davon dazu, mit 20 % ein Fünftel.`),
      h('p', {}, 'Sind mehrere Materialien angegeben, zählt jedes mit seinem Anteil.')),
    tippHinweis('Tippe auf ein Material: Darunter siehst du, was es bei 100 %, 50 % und 20 % ausmacht.'),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle pflege-tabelle pflege-tabelle-klein' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Material'), h('th', {}, 'Aufschlag € bei 100 %'))),
      h('tbody', {}, d.materialien.map((m) => {
        const a = orig.materialien.find((x) => x.id === m.id);
        const beispiel = () => [
          h('p', { class: 'pflege-rechnung-titel' }, `So rechnet die App mit ${m.name} (Beispiel: ${mantel.name}, ${euroKurz(mantel.von)}):`),
          h('ul', { class: 'pflege-beispiele' }, [100, 50, 20].map((anteil) => {
            const r = berechneOrdnerPreis(d, { teil: mantel, materialien: { [m.id]: anteil } });
            const plus = (m.aufschlag * anteil) / 100;
            return h('li', {}, h('span', {}, `${anteil} % ${m.name}`), h('span', { class: 'pflege-kette' }, `${euroKurz(mantel.von)} + ${euro(plus)} = `, h('strong', {}, spanne(r.von, r.bis, r.ab))));
          }))];
        return mitBeispiel(h('tr', { class: 'pflege-zeile' },
          h('th', { scope: 'row', 'data-label': 'Material' }, m.name),
          h('td', { 'data-label': 'Aufschlag € bei 100 %' }, zahlFeld(m.aufschlag, (z) => { m.aufschlag = z; }, { label: `${m.name}: Aufschlag`, vorher: a?.aufschlag }))), SP, beispiel);
      })))),
    h('p', { class: 'leise' }, 'Neue Materialien kann Claude ergänzen, weil dafür auch ein Knopf im Laden nötig ist.'),
  ];
}

// ---------- Oberkategorien ----------
function oberTab(neuZeichnen) {
  const ober = d.oberkategorien ?? [];
  const teile = d.teile.filter((t) => t.bereich === 'teile').sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const name = new Map(d.teile.map((t) => [t.id, t.name]));
  const zugeordnet = new Set(ober.flatMap((o) => o.teile));
  const ohne = teile.filter((t) => !zugeordnet.has(t.id));
  return [
    erklaerKasten(
      ['In welcher ', h('strong', {}, 'Oberkategorie'), ' (z. B. „Hosen“) ein Kleidungsstück im Laden steht. Ein Kleidungsstück darf in mehreren stehen.'],
      ['Gar nicht. Hier geht es nur ums Finden. Die Preise stehen unter „Grundpreise“.']),
    ohne.length > 0 && h('div', { class: 'hinweisband' },
      h('p', {}, h('strong', {}, `${ohne.length === 1 ? 'Ein Kleidungsstück steht' : `${ohne.length} Kleidungsstücke stehen`} in keiner Oberkategorie: `),
        ohne.map((t) => t.name).join(', '), '. Man findet sie im Laden nur unter „Alle Kleidungsstücke A–Z“.')),
    h('div', { class: 'pflege-ober' }, [...ober].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((o) => {
      const auswahl = h('select', { 'aria-label': `Kleidungsstück zu ${o.name} hinzufügen`, onchange: (e) => {
        if (!e.target.value) return;
        o.teile.push(e.target.value); speichern(); neuZeichnen();
      } }, h('option', { value: '' }, '+ Kleidungsstück hinzufügen …'),
      teile.filter((t) => !o.teile.includes(t.id)).map((t) => h('option', { value: t.id }, t.name)));
      return h('section', { class: 'pflege-ober-karte' },
        h('div', { class: 'pflege-ober-kopf' },
          h('img', { src: `icons/ordner/ober-${o.id}.svg`, alt: '', width: 36, height: 36, onerror: (e) => e.target.remove() }),
          h('input', { type: 'text', value: o.name, 'aria-label': 'Name der Oberkategorie', oninput: (e) => { const n = e.target.value.trim(); if (n) { o.name = n; speichern(); } } })),
        h('details', { class: 'pflege-ober-inhalt', open: offeneOber.has(o.id), ontoggle: (e) => { if (e.target.open) offeneOber.add(o.id); else offeneOber.delete(o.id); } },
          h('summary', {}, `${o.teile.filter((id) => name.has(id)).length} Kleidungsstücke ansehen und ändern`),
        h('ul', { class: 'pflege-chips' }, o.teile.filter((id) => name.has(id)).map((id) => h('li', {},
          h('span', {}, name.get(id)),
          h('button', { type: 'button', class: 'chip-weg', 'aria-label': `${name.get(id)} aus ${o.name} entfernen`, title: 'Aus dieser Oberkategorie entfernen', onclick: () => {
            o.teile = o.teile.filter((x) => x !== id); speichern(); neuZeichnen();
          } }, '✕')))),
        auswahl));
    })),
    h('p', { class: 'leise' }, '✕ nimmt ein Kleidungsstück nur aus dieser Oberkategorie heraus. Gelöscht wird es dadurch nicht. Ganz neue Oberkategorien kann Claude anlegen, weil sie ein eigenes Bild brauchen.'),
  ];
}

// ---------- Regeln ----------
function regelnTab() {
  const r = d.regeln;
  const ra = orig.regeln;
  const { billig, teuer } = beispielTeile();
  const marke = beispielMarke();
  const markenBeispiel = h('div', { class: 'pflege-live', 'aria-live': 'polite' });
  const rundBeispiel = h('div', { class: 'pflege-live', 'aria-live': 'polite' });
  const zeichneBeispiele = () => {
    if (marke) {
      leere(markenBeispiel, h('p', { class: 'pflege-rechnung-titel' }, `Beispiel mit ${marke.name} (+${euroKurz(marke.aufschlag.von)}):`),
        h('ul', { class: 'pflege-beispiele' }, [billig, teuer].filter(Boolean).map((t) => {
          const x = berechneOrdnerPreis(d, { teil: t, marke });
          const mp = x.posten.find((p) => p.art === 'marke');
          return h('li', {}, h('span', {}, `${t.name} (${euroKurz(t.von)})`), h('span', { class: 'pflege-kette' }, `Marke ${mp?.wert ?? '+0 €'} → `, h('strong', {}, spanne(x.von, x.bis, x.ab))));
        })));
    }
    const seide = d.materialien.find((m) => m.id === 'seide') ?? d.materialien[0];
    if (seide && billig) {
      const x = berechneOrdnerPreis(d, { teil: billig, materialien: { [seide.id]: 33 } });
      const roh = billig.von + (seide.aufschlag * 33) / 100;
      leere(rundBeispiel, h('p', { class: 'pflege-rechnung-titel' }, 'Beispiel:'),
        h('p', {}, `${billig.name} ${euro(billig.von)} + 33 % ${seide.name} ${euro((seide.aufschlag * 33) / 100)} = ${euro(roh)}, im Laden: `, h('strong', {}, spanne(x.von, x.bis, x.ab))));
    }
  };
  // Beispiele hängen nicht an einer Zeile, sondern an den Regelfeldern
  const regel = (titel, erklaerung, feld, beispiel) => h('section', { class: 'pflege-regel' },
    h('h3', {}, titel), h('p', { class: 'leise' }, erklaerung), feld, beispiel);
  const mitLive = (el) => { el.addEventListener('input', () => setTimeout(zeichneBeispiele)); return el; };
  zeichneBeispiele();
  return [
    erklaerKasten(
      ['Die Regeln, nach denen die App rechnet: ab wann eine Marke voll zählt und worauf am Ende gerundet wird.'],
      ['Diese Regeln gelten für alle Kleidungsstücke gleichzeitig. Bitte nur ändern, wenn sich die Regeln im Ordner geändert haben.']),
    regel('Ab welchem Grundpreis zählt die Marke voll?',
      'Liegt der Grundpreis darunter, gibt es nur einen Teil des Markenaufschlags (siehe nächste Regel).',
      mitLive(h('label', { class: 'pflege-feld' }, h('span', {}, 'Voll ab Grundpreis €'),
        zahlFeld(r.vollerMarkenaufschlagAb, (z) => { r.vollerMarkenaufschlagAb = z; }, { label: 'Voller Markenaufschlag ab', vorher: ra.vollerMarkenaufschlagAb }))),
      markenBeispiel),
    regel('Wie viel von der Marke zählt darunter?',
      '50 % heißt: die Hälfte. Dieser Anteil gilt auch immer für Strick und Sweat.',
      mitLive(h('label', { class: 'pflege-feld' }, h('span', {}, 'Anteil in %'),
        zahlFeld(Math.round(r.halberFaktor * 100), (z) => { r.halberFaktor = Math.min(z, 100) / 100; }, { label: 'Anteil in Prozent', vorher: Math.round(ra.halberFaktor * 100) }))),
      null),
    regel('Worauf wird der Preis gerundet?',
      '0,50 heißt: Preise enden immer auf ,00 oder ,50. Bei 1 gibt es nur ganze Euro.',
      mitLive(h('label', { class: 'pflege-feld' }, h('span', {}, 'Runden auf €'),
        zahlFeld(r.rundung, (z) => { if (z > 0) r.rundung = z; }, { label: 'Rundung', vorher: ra.rundung }))),
      rundBeispiel),
    regel('Stand der Preisliste',
      'Steht oben in der Preisliste, damit alle wissen, wie aktuell sie ist. Nach einer Preisänderung bitte das Datum anpassen.',
      h('label', { class: 'pflege-feld breit' }, h('span', {}, 'Stand'),
        h('input', { type: 'text', value: d.stand ?? '', oninput: (e) => { d.stand = e.target.value; speichern(); } })),
      null),
  ];
}

// ---------- Neuware ----------
function neuwareTab(neuZeichnen) {
  const probe = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'z. B. 39,99' });
  const probeErgebnis = h('p', { class: 'pflege-live', 'aria-live': 'polite' });
  const beispiele = h('div', { class: 'pflege-live', 'aria-live': 'polite' });
  const weg = (z) => ` (${anteilText(d)} von ${euro(z)}, auf 0,50 € abgerundet)`;
  const zeigeProbe = () => {
    const z = zahl(probe.value);
    if (!(z > 0)) { probeErgebnis.textContent = 'Trag einen Neupreis ein.'; return; }
    const r = neuwarePreis(d, z);
    leere(probeErgebnis, 'Preis im Laden: ', h('strong', {}, euro(r.preis)), r.mindest ? ' (Mindestpreis 0,50 €)' : weg(z));
  };
  const zeigeAnteil = () => {
    leere(beispiele, h('p', { class: 'pflege-rechnung-titel' }, `So rechnet die App mit ${anteilText(d)} vom Neupreis:`),
      h('ul', { class: 'pflege-beispiele' }, [19.99, 39.99, 99.99].map((z) => {
        const r = neuwarePreis(d, z);
        return h('li', {}, h('span', {}, `Neupreis ${euro(z)}`), h('span', { class: 'pflege-kette' }, '→ ', h('strong', {}, euro(r.preis))));
      })));
    zeigeProbe();
  };
  probe.addEventListener('input', zeigeProbe);
  const prozent = (a) => Math.round(a * 10) / 10;
  const anteilFeld = zahlFeld(prozent(neuwareAnteil(d)), (z) => {
    if (!(z > 0 && z <= 100)) return;
    if (istDrittel(z)) delete d.regeln.neuwareAnteil; else d.regeln.neuwareAnteil = z;
  }, { label: 'Anteil vom Neupreis in Prozent', vorher: prozent(neuwareAnteil(orig)) });
  anteilFeld.addEventListener('input', () => setTimeout(zeigeAnteil));
  zeigeAnteil();
  return [
    erklaerKasten(
      ['Wie viel ', h('strong', {}, 'vom Neupreis'), ' ein Kleidungsstück kostet, wenn der Neupreis bekannt ist: bei Neuware mit Etikett und bei der Suche mit Google Lens. Vorgabe ist 1/3.'],
      ['Die App nimmt den eingestellten Anteil vom Neupreis und rundet auf 0,50 € ab. Marke und Material zählen dabei nicht. Bei 40 % statt 1/3 wird zum Beispiel aus 39,99 € Neupreis 15,50 € statt 13,00 €.']),
    h('section', { class: 'pflege-regel' },
      h('h3', {}, 'Anteil vom Neupreis'),
      h('p', { class: 'leise' }, '33,3 heißt 1/3, die Vorgabe. Bei 35 oder 40 wird alles mit Neupreis etwas teurer, zum Beispiel wenn die Preise allgemein steigen.'),
      h('div', { class: 'pflege-neu-felder' },
        h('label', { class: 'pflege-feld' }, h('span', {}, 'Anteil in %'), anteilFeld),
        h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => { delete d.regeln.neuwareAnteil; speichern(); neuZeichnen(); } }, 'Zurück auf 1/3')),
      beispiele),
    h('div', { class: 'pflege-probe' },
      h('p', { class: 'pflege-neu-titel' }, 'Ausprobieren'),
      h('label', { class: 'pflege-feld' }, h('span', {}, 'Neupreis €'), probe), probeErgebnis),
  ];
}

// ---------- Nicht gefunden (Carsten 29.11.2026) ----------
// Suchbegriffe ohne Treffer, nach Häufigkeit sortiert. Mit einem Tipp als Marke oder Kleidungsstück aufnehmen,
// als anderen Namen für einen vorhandenen Eintrag merken oder ignorieren. Was die gültige Liste inzwischen findet,
// verschwindet von selbst.
let ngSortierung = 'anzahl';
let ngMindestens = 1;
let ngIgnorierte = false;
let ngPasswort = ''; // nur im Speicher, solange die Seite offen ist
let ngOffen = null; // Gruppe, bei der „Anderer Name für …“ aufgeklappt ist
let vorbelegung = null; // { art: 'marke' | 'teil', name } für die Formulare „Neue Marke“ / „Neues Kleidungsstück“

const datum = (iso) => { const z = new Date(iso); return Number.isNaN(z.getTime()) ? '' : z.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

function nichtGefundenTab(neuZeichnen) {
  const box = h('div', { class: 'ng', 'aria-live': 'polite' }, h('p', { class: 'leise' }, 'Liste wird geladen …'));
  const meldung = h('p', { class: 'pflege-server-meldung', role: 'status' });
  const zeigeFehler = (e) => { meldung.className = 'pflege-server-meldung fehler-text'; meldung.textContent = e.message; };

  (async () => {
    const liste = await ladeNichtGefunden();
    const { quelle } = liste;
    // Von selbst aufräumen: Was die gültige Liste jetzt findet, ist erledigt.
    const erledigt = Object.entries(liste.eintraege).filter(([, e]) => wirdGefunden(orig, e.text)).map(([k]) => k);
    if (erledigt.length && (quelle === 'geraet' || ngPasswort)) {
      try { await aendereNichtGefunden(quelle, 'entfernen', erledigt, ngPasswort); } catch { /* beim nächsten Mal */ }
    }
    for (const k of erledigt) delete liste.eintraege[k];
    const ignoriert = new Set(liste.ignoriert);
    const alle = gruppiere(liste.eintraege);
    const istIgnoriert = (g) => g.schluessel.every((k) => ignoriert.has(k));
    const sichtbar = alle.filter((g) => (ngIgnorierte ? istIgnoriert(g) : !istIgnoriert(g)) && g.anzahl >= ngMindestens)
      .sort(ngSortierung === 'anzahl'
        ? (a, b) => b.anzahl - a.anzahl || b.zuletzt.localeCompare(a.zuletzt)
        : (a, b) => b.zuletzt.localeCompare(a.zuletzt) || b.anzahl - a.anzahl);
    const zahlIgnoriert = alle.filter(istIgnoriert).length;

    const aktion = async (art, g, knopf) => {
      if (quelle === 'server' && !ngPasswort) {
        meldung.className = 'pflege-server-meldung fehler-text';
        meldung.textContent = 'Bitte oben zuerst das Admin-Passwort eintragen.';
        box.querySelector('#ng-passwort')?.focus();
        return;
      }
      if (knopf) knopf.disabled = true;
      try { await aendereNichtGefunden(quelle, art, g.schluessel, ngPasswort); neuZeichnen(); } catch (e) { zeigeFehler(e); if (knopf) knopf.disabled = false; }
    };
    const aufnehmen = (art, g) => { vorbelegung = { art, name: g.text }; tab = art === 'marke' ? 'marken' : 'grund'; if (art === 'teil') bereich = 'teile'; neuZeichnen(); };
    // Als anderen Namen bei einer Marke oder einem Kleidungsstück im Entwurf eintragen (Feld „auch“).
    const alsName = (ziel, g) => {
      ziel.auch = [...new Set([...(ziel.auch ?? []), g.text])];
      ngOffen = null;
      speichern(); neuZeichnen();
    };

    const zeile = (g) => {
      const imEntwurf = wirdGefunden(d, g.text);
      const kopfzeile = h('div', { class: 'ng-kopf' },
        h('span', { class: 'ng-anzahl', 'aria-label': `${g.anzahl}-mal gesucht` }, `${g.anzahl}×`),
        h('span', { class: 'ng-text' }, `„${g.text}“`,
          h('small', {}, [g.art === 'marke' ? 'bei den Marken gesucht' : 'in der Suche', `zuletzt ${datum(g.zuletzt)}`].join(' · '))));
      const varianten = g.varianten.length > 1 && h('p', { class: 'ng-varianten' }, 'Auch so geschrieben: ',
        g.varianten.slice(1, 6).map((v) => `„${v.text}“ (${v.anzahl}×)`).join(', '));
      if (imEntwurf) {
        return h('li', { class: 'ng-eintrag ng-erledigt' }, kopfzeile, varianten,
          h('p', { class: 'ng-hinweis' }, '✓ In deinem Entwurf schon aufgenommen. Nach dem Speichern verschwindet der Begriff von selbst aus dieser Liste.'));
      }
      const offenHier = ngOffen === g.schluessel[0];
      const knopf = (text, onclick, klasse = 'knopf-leise') => h('button', { type: 'button', class: `knopf ${klasse}`, onclick }, text);
      const vorschlag = offenHier && (() => {
        const v = vorschlaege(d, g.text, 4);
        const optionen = [...d.marken.map((m) => ({ wert: `${m.name} (Marke)`, x: m })), ...d.teile.map((t) => ({ wert: `${t.name} (Kleidungsstück)`, x: t }))];
        const feld = h('input', { type: 'text', list: 'ng-ziele', placeholder: 'Marke oder Kleidungsstück', autocomplete: 'off', 'aria-label': 'Gehört zu' });
        return h('div', { class: 'ng-zuordnen' },
          h('p', {}, `„${g.text}“ ist ein anderer Name für …`),
          v.length > 0 && h('div', { class: 'ng-vorschlaege' }, v.map((x) => knopf(`${x.x.name} (${x.art === 'marke' ? 'Marke' : 'Kleidungsstück'})`, () => alsName(x.x, g)))),
          h('form', { class: 'pflege-neu-felder', onsubmit: (e) => {
            e.preventDefault();
            const o = optionen.find((x) => x.wert === feld.value.trim()) ?? optionen.find((x) => x.x.name.toLowerCase() === feld.value.trim().toLowerCase());
            feld.classList.toggle('ungueltig', !o);
            if (o) alsName(o.x, g);
          } },
          h('label', { class: 'pflege-feld breit' }, h('span', {}, 'Oder selbst wählen'), feld),
          h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Zuordnen')),
          h('datalist', { id: 'ng-ziele' }, optionen.map((o) => h('option', { value: o.wert }))),
          h('p', { class: 'leise' }, 'Danach findet die Suche den Begriff, ohne dass ein neuer Eintrag nötig ist. Das gilt nach dem Speichern der Preisliste.'));
      })();
      return h('li', { class: 'ng-eintrag' }, kopfzeile, varianten,
        h('div', { class: 'ng-knoepfe' },
          ngIgnorierte
            ? knopf('Wieder anzeigen', (e) => aktion('zurueck', g, e.currentTarget))
            : [
              g.art === 'marke' ? knopf('Als Marke aufnehmen', () => aufnehmen('marke', g), 'knopf-haupt') : knopf('Als Kleidungsstück aufnehmen', () => aufnehmen('teil', g), 'knopf-haupt'),
              g.art === 'marke' ? knopf('Als Kleidungsstück aufnehmen', () => aufnehmen('teil', g)) : knopf('Als Marke aufnehmen', () => aufnehmen('marke', g)),
              knopf(offenHier ? 'Zuordnen schließen' : 'Anderer Name für …', () => { ngOffen = offenHier ? null : g.schluessel[0]; neuZeichnen(); }),
              knopf('Ignorieren', (e) => aktion('ignorieren', g, e.currentTarget)),
            ]),
        vorschlag);
    };

    const segment = (wert, aktuell, text, setze) => h('button', { type: 'button', class: `segment-knopf${aktuell === wert ? ' aktiv' : ''}`, 'aria-pressed': String(aktuell === wert), onclick: () => { setze(wert); neuZeichnen(); } }, text);
    const passwortFeld = quelle === 'server' && h('label', { class: 'pflege-feld ng-passwort' }, h('span', {}, 'Admin-Passwort (für Ignorieren und Aufräumen)'),
      h('input', { type: 'password', id: 'ng-passwort', value: ngPasswort, autocomplete: 'current-password',
        onchange: (e) => { ngPasswort = e.target.value; neuZeichnen(); } }));
    leere(box,
      h('p', { class: 'ng-quelle' }, quelle === 'server'
        ? 'Die Liste kommt vom Webspace und enthält die Suchen aller Geräte und Filialen.'
        : 'Die Liste enthält nur die Suchen auf diesem Gerät. Nach dem Umzug auf den Webspace sammelt sie die Suchen aller Geräte und Filialen.'),
      passwortFeld,
      h('div', { class: 'ng-filter' },
        h('div', { class: 'segmente', role: 'group', 'aria-label': 'Sortieren' },
          segment('anzahl', ngSortierung, 'Häufigste zuerst', (w) => { ngSortierung = w; }),
          segment('datum', ngSortierung, 'Neueste zuerst', (w) => { ngSortierung = w; })),
        h('label', { class: 'pflege-feld ng-mindestens' }, h('span', {}, 'Zeigen ab'),
          h('select', { onchange: (e) => { ngMindestens = Number(e.target.value); neuZeichnen(); } },
            [1, 2, 3, 5, 10].map((n) => h('option', { value: String(n), selected: ngMindestens === n }, n === 1 ? 'allen' : `${n}-mal gesucht`))))),
      meldung,
      sichtbar.length
        ? h('ul', { class: 'ng-liste' }, sichtbar.map(zeile))
        : h('p', { class: 'leise ng-leer' }, ngIgnorierte ? 'Keine ignorierten Begriffe.'
          : alle.length ? 'Kein Begriff wurde so oft gesucht. Stell oben „Zeigen ab“ niedriger.' : 'Noch nichts: Bisher hat die Suche alles gefunden.'),
      (zahlIgnoriert > 0 || ngIgnorierte) && h('button', { type: 'button', class: 'knopf knopf-leise ng-ignorierte', onclick: () => { ngIgnorierte = !ngIgnorierte; neuZeichnen(); } },
        ngIgnorierte ? '‹ Zurück zur Liste' : `Ignorierte Begriffe zeigen (${zahlIgnoriert})`));
  })().catch((e) => leere(box, h('p', { class: 'fehler-text' }, `Die Liste konnte nicht geladen werden: ${e.message}`)));

  return [
    erklaerKasten(
      ['Nichts. Hier siehst du, wonach im Laden gesucht wurde, ', h('strong', {}, 'ohne dass die App etwas gefunden hat'), '. Daraus kannst du mit einem Tipp eine neue Marke oder ein neues Kleidungsstück machen.'],
      ['Erst wenn du einen Begriff aufnimmst und die Preisliste speicherst. Gespeichert wird nur der Begriff, wie oft und wann er gesucht wurde. Nicht, wer gesucht hat.']),
    hilfe('Was bedeuten die Knöpfe?',
      h('dl', { class: 'pflege-begriffe' },
        h('dt', {}, 'Als Marke aufnehmen'), h('dd', {}, 'Öffnet „Neue Marke“ mit dem Namen schon eingetragen. Den Aufschlag oder „A“ trägst du selbst ein.'),
        h('dt', {}, 'Als Kleidungsstück aufnehmen'), h('dd', {}, 'Öffnet „Neues Kleidungsstück“ mit dem Namen schon eingetragen. Grundpreis und Oberkategorie trägst du selbst ein.'),
        h('dt', {}, 'Anderer Name für …'), h('dd', {}, 'Für Tippfehler oder andere Wörter, zum Beispiel „Bolero“ für eine dünne Jacke. Die Suche findet dann den vorhandenen Eintrag.'),
        h('dt', {}, 'Ignorieren'), h('dd', {}, 'Für Unsinn oder Dinge, die bewusst nicht in die Liste gehören. Der Begriff bleibt ausgeblendet, auch wenn er wieder gesucht wird. Unten kannst du ihn wieder anzeigen.'),
        h('dt', {}, 'Von selbst aufräumen'), h('dd', {}, 'Findet die gespeicherte Preisliste einen Begriff, verschwindet er aus dieser Liste. Ähnliche Schreibweisen wie „Nordface“ und „Northface“ zählen zusammen.'))),
    box,
  ];
}

/** Nach dem Speichern auf dem Webspace: Begriffe, die die neue Liste findet, aus „Nicht gefunden“ löschen. */
async function raeumeNichtGefundenAuf(liste, passwort) {
  try {
    const ng = await ladeNichtGefunden();
    const erledigt = Object.entries(ng.eintraege).filter(([, e]) => wirdGefunden(liste, e.text)).map(([k]) => k);
    await aendereNichtGefunden(ng.quelle, 'entfernen', erledigt, passwort);
  } catch { /* beim nächsten Öffnen des Bereichs */ }
}
