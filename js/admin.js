// Admin-Bereich: Marken, Grundpreise, Faktoren und feste Preise pflegen, CSV importieren/exportieren.
import { h, leere } from './dom.js';
import { TABELLEN, exportiere, importiere, slug, zahl } from './csv.js';
import { buchstabe, formatEuro } from './pricing.js';
import { download, ladeStandardDaten, speichereDaten, verwerfeLokaleAenderungen } from './store.js';
import { istAusstehend, merkeAusstehend, pruefeSchreibschluessel, schreibschluessel, setzeSchreibschluessel, speichereZentral, zentralAktiv } from './zentral.js';

let tab = 'marken';
let markenFilter = '';

let speicherTimer = null;
let syncHoerer = null;

const uhrzeit = (t) => t ? new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

function statusText(ctx) {
  if (speicherTimer) return 'Wird gespeichert …';
  if (!zentralAktiv()) {
    return ctx.quelle === 'lokal' ? 'Dieses Gerät nutzt eigene, geänderte Preise (nur auf diesem Gerät).' : 'Standard-Preisliste aus dem Repository.';
  }
  if (istAusstehend(ctx.filiale.id)) {
    return schreibschluessel()
      ? 'Änderungen sind auf diesem Gerät gespeichert und werden zentral nachgereicht, sobald Internet da ist.'
      : 'Änderungen sind nur auf diesem Gerät gespeichert. Zum zentralen Speichern oben den Schreibschlüssel eingeben.';
  }
  if (ctx.quelle === 'standard') return 'Zentrale Preisliste ist eingerichtet, aber noch leer. Die erste Änderung legt sie für alle Geräte an.';
  return `Zentrale Preisliste für alle Geräte${ctx.geaendert ? `, zuletzt geändert am ${uhrzeit(ctx.geaendert)}` : ''}.`;
}

export function zeigeAdmin(app, ctx, schliessen) {
  const neuZeichnen = () => zeigeAdmin(app, ctx, schliessen);
  const fid = ctx.filiale.id;
  const status = h('span', { class: 'admin-status', role: 'status' }, statusText(ctx));
  // Nach neuZeichnen gibt es ein neues Status-Element, daher jedes Mal suchen.
  const setzeStatus = (t) => { const el = document.querySelector('.admin-status'); if (el) el.textContent = t; };
  const zentralSpeichern = async () => {
    const r = await speichereZentral(fid, ctx.daten);
    speicherTimer = null;
    if (r.ok) Object.assign(ctx, { quelle: 'zentral', geaendert: r.geaendert });
    setzeStatus(r.ok ? `Gespeichert für alle Geräte (${uhrzeit(r.geaendert)}).`
      : r.fehler === 'schluessel-falsch' ? 'Nicht zentral gespeichert: Der Schreibschlüssel stimmt nicht mehr. Bitte neu eingeben.'
        : statusText(ctx));
  };
  const speichern = () => {
    if (!zentralAktiv()) {
      speichereDaten(fid, ctx.daten);
      ctx.quelle = 'lokal';
      status.textContent = 'Gespeichert auf diesem Gerät.';
      return;
    }
    // Kurz warten, damit beim Tippen nicht jede Ziffer einzeln gesendet wird.
    merkeAusstehend(fid, ctx.daten);
    clearTimeout(speicherTimer);
    speicherTimer = setTimeout(zentralSpeichern, 700);
    setzeStatus('Wird gespeichert …');
  };

  // Hinweis, wenn ein anderes Gerät inzwischen etwas geändert hat.
  if (syncHoerer) document.removeEventListener('zms:sync', syncHoerer);
  const fremdHinweis = h('div', { class: 'hinweisband sync-hinweis', hidden: !ctx.wartend },
    'Auf einem anderen Gerät wurde die Preisliste geändert. ',
    h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => {
      Object.assign(ctx, { daten: ctx.wartend.daten, geaendert: ctx.wartend.geaendert, quelle: 'zentral', wartend: null });
      neuZeichnen();
    } }, 'Neuen Stand laden'));
  syncHoerer = () => {
    if (!document.contains(status)) return;
    fremdHinweis.hidden = !ctx.wartend;
    status.textContent = statusText(ctx);
  };
  document.addEventListener('zms:sync', syncHoerer);

  const freischalten = zentralAktiv() && !schreibschluessel() && schluesselFormular(ctx, neuZeichnen);

  const tabs = [
    ['marken', 'Marken'],
    ['grundpreise', 'Arten & Grundpreise'],
    ['faktoren', 'Aufschläge & Zustand'],
    ['produkte', 'Feste Preise'],
    ['daten', 'Import / Export'],
  ];

  let inhalt;
  if (tab === 'marken') inhalt = markenTab(ctx, speichern, neuZeichnen);
  else if (tab === 'grundpreise') inhalt = grundpreiseTab(ctx, speichern, neuZeichnen);
  else if (tab === 'faktoren') inhalt = faktorenTab(ctx, speichern, neuZeichnen);
  else if (tab === 'produkte') inhalt = produkteTab(ctx, speichern, neuZeichnen);
  else inhalt = datenTab(ctx, speichern, neuZeichnen);

  leere(app, h('div', { class: 'admin' },
    h('div', { class: 'admin-kopf' },
      h('h2', {}, `Preisliste verwalten · ${ctx.daten.filiale?.name ?? ''}`),
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: schliessen }, 'Fertig')),
    status,
    fremdHinweis,
    freischalten,
    h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, name]) =>
      h('button', { type: 'button', role: 'tab', class: `tab${tab === id ? ' aktiv' : ''}`, 'aria-selected': String(tab === id),
        onclick: () => { tab = id; neuZeichnen(); } }, name))),
    h('div', { class: 'tab-inhalt' }, inhalt)));
}

function stufenSelect(d, wert, onchange) {
  return h('select', { onchange: (e) => onchange(e.target.value), 'aria-label': 'Preisstufe' },
    d.stufen.map((s) => h('option', { value: s.id, selected: s.id === wert }, s.name)));
}

function zahlFeld(wert, onchange, attrs = {}) {
  return h('input', {
    type: 'text', inputmode: 'decimal', class: 'zahl', value: String(wert ?? '').replace('.', ','),
    onchange: (e) => {
      const z = zahl(e.target.value);
      if (Number.isFinite(z) && z >= 0) { e.target.classList.remove('ungueltig'); onchange(z); }
      else e.target.classList.add('ungueltig');
    },
    ...attrs,
  });
}

function markenTab(ctx, speichern, neuZeichnen) {
  const d = ctx.daten;
  const tabelle = h('tbody');
  const rahmen = h('div', { class: 'tabelle-scroll' });
  const leiste = h('div', { class: 'abc abc-admin', role: 'group', 'aria-label': 'Zu Buchstabe springen' });
  const zeichne = () => {
    const q = markenFilter.toLowerCase();
    // Nach Anfangsbuchstabe gruppiert (wie die A–Z-Leiste), Ziffern und Zeichen am Ende.
    const rang = (m) => { const x = buchstabe(m.name); return x === '#' ? '~' : x; };
    const liste = d.marken.filter((m) => !q || m.name.toLowerCase().includes(q))
      .sort((a, b) => rang(a).localeCompare(rang(b)) || a.name.localeCompare(b.name, 'de'));
    // Zwischenzeilen A, B, C … damit man beim Scrollen sieht, wo man ist.
    const zeilen = [];
    const vorhanden = new Set();
    let letzter = null;
    for (const m of liste) {
      const b = buchstabe(m.name);
      if (b !== letzter) {
        letzter = b; vorhanden.add(b);
        zeilen.push(h('tr', { class: 'buchstabe-zeile', id: `marken-${b === '#' ? 'ziffer' : b}` },
          h('th', { colspan: 4, scope: 'colgroup' }, b === '#' ? '0–9 und Zeichen' : b)));
      }
      zeilen.push(markenZeile(m));
    }
    leere(tabelle, zeilen);
    leere(leiste, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map((b) => h('button', {
      type: 'button', class: 'abc-knopf', disabled: !vorhanden.has(b), 'aria-label': b === '#' ? 'Marken mit Ziffer oder Zeichen' : `Marken mit ${b}`,
      onclick: () => {
        const ziel = tabelle.querySelector(`#marken-${b === '#' ? 'ziffer' : b}`);
        if (!ziel) return;
        const kopf = rahmen.querySelector('thead')?.offsetHeight ?? 0;
        rahmen.scrollIntoView({ block: 'nearest' });
        rahmen.scrollTo({ top: ziel.offsetTop - kopf });
      },
    }, b)));
  };
  const markenZeile = (m) => (h('tr', {},
      h('td', {}, h('input', { type: 'text', value: m.name, 'aria-label': 'Markenname', onchange: (e) => { m.name = e.target.value.trim() || m.name; speichern(); } })),
      h('td', {}, stufenSelect(d, m.stufe, (v) => { m.stufe = v; speichern(); })),
      h('td', { class: 'mitte' }, h('input', { type: 'checkbox', checked: !!m.haeufig, 'aria-label': 'Häufig', onchange: (e) => { m.haeufig = e.target.checked; speichern(); } })),
      h('td', {}, h('button', { type: 'button', class: 'loeschen', 'aria-label': `${m.name} löschen`, onclick: () => {
        d.marken = d.marken.filter((x) => x !== m);
        d.produkte = d.produkte.filter((p) => p.marke !== m.id);
        speichern(); zeichne();
      } }, '✕'))));
  zeichne();
  const neuName = h('input', { type: 'text', placeholder: 'Neue Marke', 'aria-label': 'Neue Marke' });
  let neuStufe = d.stufen[0].id;
  return [
    h('p', { class: 'erklaerung' }, '„Häufig“ zeigt die Marke direkt als Kachel an, ohne Suche.'),
    h('form', { class: 'zeile-neu', onsubmit: (e) => {
      e.preventDefault();
      const name = neuName.value.trim();
      if (!name) return;
      let id = slug(name);
      while (d.marken.some((m) => m.id === id)) id += '-2';
      d.marken.push({ id, name, stufe: neuStufe, haeufig: false });
      speichern(); markenFilter = ''; neuZeichnen();
    } }, neuName, stufenSelect(d, neuStufe, (v) => { neuStufe = v; }), h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('input', { type: 'search', class: 'suchfeld', placeholder: 'Marken filtern', value: markenFilter,
      oninput: (e) => { markenFilter = e.target.value; zeichne(); } }),
    leiste,
    (leere(rahmen, h('table', { class: 'tabelle tabelle-marken' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Marke'), h('th', {}, 'Stufe'), h('th', {}, 'Häufig'), h('th', {}, ''))),
      tabelle)), rahmen),
  ];
}

function grundpreiseTab(ctx, speichern, neuZeichnen) {
  const d = ctx.daten;
  return [
    h('div', { class: 'erklaerung' },
      h('p', {}, h('strong', {}, 'Die Zahl neben jeder Art ist der Grundpreis in Euro.'),
        ' Das ist der Preis für ein Teil einer günstigen Marke im Zustand „Sehr gut“, ohne besonderes Material. Darauf rechnet die App die Aufschläge.'),
      h('p', {}, 'Beispiel: T-Shirt mit Grundpreis 2 bedeutet 2 € für ein T-Shirt einer günstigen Marke. Bei einer Marke der Stufe „Mittel“ (+50 %) werden daraus 3 €, bei Gebrauchsspuren entsprechend weniger.'),
      h('p', {}, 'Rechts stehen die Materialien, die bei dieser Art zur Auswahl angeboten werden, zum Beispiel Wolle oder Leinen. Wie viel Aufschlag ein Material bringt, steht im Tab „Aufschläge & Zustand“. Mehrere Materialien mit Komma trennen.')),
    h('div', { class: 'arten-gitter' }, d.kategorien.map((k) => {
      const neu = h('input', { type: 'text', placeholder: 'Neue Art', 'aria-label': `Neue Art für ${k.name}` });
      const neuPreis = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'Preis', 'aria-label': 'Grundpreis' });
      return h('div', { class: 'faktor-block' },
        h('h3', {}, `${k.icon && !/\.(svg|png|webp)$/i.test(k.icon) ? `${k.icon} ` : ''}${k.name}`),
        h('table', { class: 'tabelle' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Art'), h('th', {}, 'Grundpreis €'), h('th', {}, 'Materialien zur Auswahl'), h('th', {}, ''))),
          h('tbody', {}, (k.arten ?? []).map((a) => h('tr', {},
            h('td', {}, h('input', { type: 'text', value: a.name, 'aria-label': 'Art', onchange: (e) => { a.name = e.target.value.trim() || a.name; speichern(); } })),
            h('td', {}, zahlFeld(a.grundpreis, (v) => { a.grundpreis = v; speichern(); }, { 'aria-label': `Grundpreis ${a.name}` })),
            h('td', { class: 'mat-zelle' }, materialFeld(d, a, speichern)),
            h('td', {}, h('button', { type: 'button', class: 'loeschen', 'aria-label': `${a.name} löschen`, disabled: k.arten.length <= 1, onclick: () => {
              k.arten = k.arten.filter((x) => x !== a); speichern(); neuZeichnen();
            } }, '✕')))))),
        h('form', { class: 'zeile-neu', onsubmit: (e) => {
          e.preventDefault();
          const p = zahl(neuPreis.value);
          if (!neu.value.trim() || !Number.isFinite(p)) return;
          let id = slug(neu.value);
          while (k.arten.some((x) => x.id === id)) id += '-2';
          k.arten.push({ id, name: neu.value.trim(), grundpreis: p });
          speichern(); neuZeichnen();
        } }, neu, neuPreis, h('button', { type: 'submit', class: 'knopf knopf-leise' }, '+')));
    })),
    rundungsInfo(d),
  ];
}

/** Kommagetrennte Liste der typischen Materialien einer Art, z. B. "Wolle, Kaschmir". */
function materialFeld(d, art, speichern) {
  const text = (art.materialien ?? []).map((id) => d.materialien.find((m) => m.id === id)?.name ?? id).join(', ');
  return h('input', {
    type: 'text', value: text, placeholder: 'keine (Schritt entfällt)', 'aria-label': `Typische Materialien ${art.name}`,
    title: 'Typische Materialien, kommagetrennt. Leer lassen, wenn es keine Aufschlag-Materialien gibt.',
    onchange: (e) => {
      const namen = e.target.value.split(',').map((x) => x.trim()).filter(Boolean);
      const ids = namen.map((n) => d.materialien.find((m) => m.name.toLowerCase() === n.toLowerCase() || m.id === n.toLowerCase())?.id);
      if (ids.some((x) => !x)) { e.target.classList.add('ungueltig'); return; }
      e.target.classList.remove('ungueltig');
      art.materialien = ids;
      speichern();
    },
  });
}

function rundungsInfo(d) {
  const r = d.einstellungen.rundung;
  return h('p', { class: 'erklaerung' }, 'Rundung: ', r.map((x) => x.bis == null
    ? `darüber auf ${formatEuro(x.schritt)}`
    : `bis ${formatEuro(x.bis)} auf ${formatEuro(x.schritt)}`).join(', '), `. Mindestpreis ${formatEuro(d.einstellungen.mindestpreis)}.`);
}

function faktorenTab(ctx, speichern, neuZeichnen) {
  const d = ctx.daten;
  const prozentListe = (schluessel, titel, loeschbar) => h('div', { class: 'faktor-block' },
    h('h3', {}, titel),
    h('table', { class: 'tabelle' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Name'), h('th', {}, 'Aufschlag %'), loeschbar && h('th', {}, ''))),
      h('tbody', {}, d[schluessel].map((x) => h('tr', {},
        h('td', {}, x.name),
        h('td', {}, zahlFeld(x.aufschlag ?? 0, (v) => { x.aufschlag = v; speichern(); }, { 'aria-label': `Aufschlag ${x.name}` })),
        loeschbar && h('td', {}, h('button', { type: 'button', class: 'loeschen', 'aria-label': `${x.name} löschen`, onclick: () => {
          d[schluessel] = d[schluessel].filter((y) => y !== x); speichern(); neuZeichnen();
        } }, '✕')))))));
  const neuMat = h('input', { type: 'text', placeholder: 'Neues Material', 'aria-label': 'Neues Material' });
  const neuAuf = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: '%', 'aria-label': 'Aufschlag in Prozent' });
  return [
    h('p', { class: 'erklaerung' }, 'Aufschläge in Prozent auf den Grundpreis. 0 heißt kein Aufschlag. Abzüge gibt es bei Marke und Material nicht. Der Materialaufschlag gilt bei 100 % Anteil und wird nach Anteil verrechnet (90 % Wolle bei +20 % ergibt +18 %).'),
    h('div', { class: 'faktoren' },
      prozentListe('stufen', 'Marken-Preisstufen', false),
      h('div', {},
        prozentListe('materialien', 'Materialien', true),
        h('form', { class: 'zeile-neu', style: { marginTop: '8px' }, onsubmit: (e) => {
          e.preventDefault();
          const p = zahl(neuAuf.value);
          if (!neuMat.value.trim() || !Number.isFinite(p) || p < 0) return;
          d.materialien.push({ id: slug(neuMat.value), name: neuMat.value.trim(), aufschlag: p });
          speichern(); neuZeichnen();
        } }, neuMat, neuAuf, h('button', { type: 'submit', class: 'knopf knopf-leise' }, '+'))),
      h('div', { class: 'faktor-block' },
        h('h3', {}, 'Zustand'),
        h('table', { class: 'tabelle' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Name'), h('th', {}, 'Faktor'))),
          h('tbody', {}, d.zustaende.map((x) => h('tr', {},
            h('td', {}, x.name),
            h('td', {}, zahlFeld(x.faktor, (v) => { x.faktor = v; speichern(); }, { 'aria-label': `Faktor ${x.name}` })))))),
        h('p', { class: 'erklaerung' }, 'Faktor 1 = unverändert, 1,2 = 20 % mehr, 0,8 = 20 % weniger.')),
      h('div', { class: 'faktor-block' },
        h('h3', {}, 'Neupreis bekannt / Google Lens'),
        h('label', { class: 'feld-zeile' }, 'Gebrauchtpreis in % vom Neupreis ',
          zahlFeld(d.einstellungen.neupreisAnteil ?? 33.33, (v) => { d.einstellungen.neupreisAnteil = v; speichern(); }, { 'aria-label': 'Gebrauchtpreis in Prozent vom Neupreis' })),
        h('p', { class: 'erklaerung' }, 'Gilt, wenn der Neupreis bekannt ist (Preisschild) oder über Google Lens gefunden wird. 33,33 zählt als genau ein Drittel: 30 € Neupreis ergeben 10 €. Ohne Aufschläge und ohne Zustand.'))),
  ];
}

function produkteTab(ctx, speichern, neuZeichnen) {
  const d = ctx.daten;
  const name = (list, id) => list.find((x) => x.id === id)?.name ?? id;
  const markeSel = h('select', { 'aria-label': 'Marke' }, [...d.marken].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((m) => h('option', { value: m.id }, m.name)));
  const katSel = h('select', { 'aria-label': 'Kategorie' }, d.kategorien.map((k) => h('option', { value: k.id }, k.name)));
  const prodName = h('input', { type: 'text', placeholder: 'Modell, z. B. 501 Jeans', 'aria-label': 'Modell' });
  const preis = h('input', { type: 'text', inputmode: 'decimal', class: 'zahl', placeholder: 'Preis', 'aria-label': 'Preis' });
  return [
    h('p', { class: 'erklaerung' }, 'Feste Preise ersetzen Grundpreis und Aufschläge. Der Zustand wird trotzdem eingerechnet.'),
    h('form', { class: 'zeile-neu', onsubmit: (e) => {
      e.preventDefault();
      const p = zahl(preis.value);
      if (!prodName.value.trim() || !Number.isFinite(p)) return;
      d.produkte.push({ id: slug(`${markeSel.value}-${prodName.value}`) + '-' + Date.now().toString(36), marke: markeSel.value, kategorie: katSel.value, name: prodName.value.trim(), preis: p });
      speichern(); neuZeichnen();
    } }, markeSel, katSel, prodName, preis, h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Hinzufügen')),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Marke'), h('th', {}, 'Kategorie'), h('th', {}, 'Modell'), h('th', {}, 'Preis'), h('th', {}, ''))),
      h('tbody', {}, d.produkte.map((p) => h('tr', {},
        h('td', {}, name(d.marken, p.marke)),
        h('td', {}, name(d.kategorien, p.kategorie)),
        h('td', {}, p.name),
        h('td', {}, zahlFeld(p.preis, (v) => { p.preis = v; speichern(); }, { 'aria-label': `Preis ${p.name}` })),
        h('td', {}, h('button', { type: 'button', class: 'loeschen', 'aria-label': `${p.name} löschen`, onclick: () => {
          d.produkte = d.produkte.filter((x) => x !== p); speichern(); neuZeichnen();
        } }, '✕'))))))),
  ];
}

function schluesselFormular(ctx, neuZeichnen) {
  const feld = h('input', { type: 'password', class: 'suchfeld', id: 'schreibschluessel', autocomplete: 'off', placeholder: 'Schreibschlüssel' });
  const meldung = h('p', { class: 'warnung', hidden: true });
  return h('form', { class: 'freischalten', onsubmit: async (e) => {
    e.preventDefault();
    const s = feld.value.trim();
    if (!s) return;
    try {
      if (!(await pruefeSchreibschluessel(s))) { meldung.textContent = 'Der Schlüssel stimmt nicht.'; meldung.hidden = false; return; }
    } catch { meldung.textContent = 'Keine Verbindung. Bitte später nochmal versuchen.'; meldung.hidden = false; return; }
    setzeSchreibschluessel(s);
    if (istAusstehend(ctx.filiale.id)) await ctx.aktualisiere();
    neuZeichnen();
  } },
    h('label', { class: 'neupreis-label', for: 'schreibschluessel' }, 'Dieses Gerät zum Ändern freischalten'),
    h('p', { class: 'erklaerung' }, 'Ansehen geht ohne. Damit Änderungen für alle Geräte gelten, einmal den Schreibschlüssel eingeben. Das Gerät merkt ihn sich.'),
    h('div', { class: 'zeile-neu' }, feld, h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Freischalten')),
    meldung);
}

function datenTab(ctx, speichern, neuZeichnen) {
  const d = ctx.daten;
  const fid = ctx.filiale.id;
  const meldung = h('div', { class: 'import-meldung', role: 'status' });
  const zeilen = Object.entries(TABELLEN).map(([id, t]) => {
    const datei = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', hidden: true, onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const text = await f.text();
      const r = importiere(ctx.daten, id, text);
      e.target.value = '';
      if (!r.anzahl) {
        leere(meldung, h('p', { class: 'warnung' }, `${t.titel}: nichts importiert.`), r.fehler.map((x) => h('p', {}, x)));
        return;
      }
      ctx.daten = r.daten;
      speichern();
      neuZeichnen();
      const neu = document.querySelector('.import-meldung');
      if (neu) leere(neu, h('p', { class: 'ok' }, `${t.titel}: ${r.anzahl} Einträge übernommen.`),
        r.fehler.length && h('p', { class: 'warnung' }, `${r.fehler.length} Zeilen übersprungen:`), r.fehler.map((x) => h('p', {}, x)));
    } });
    return h('tr', {},
      h('th', { scope: 'row' }, t.titel),
      h('td', {}, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => download(`${fid}-${id}.csv`, exportiere(ctx.daten, id)) }, 'CSV herunterladen')),
      h('td', {}, h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => datei.click() }, 'CSV importieren'), datei));
  });
  return [
    h('p', { class: 'erklaerung' },
      'CSV-Dateien lassen sich in Excel öffnen und bearbeiten (Speichern als „CSV UTF-8, Semikolon“). Ein Import ersetzt die jeweilige Tabelle komplett. Am besten erst herunterladen, bearbeiten und dann wieder importieren.'),
    h('div', { class: 'tabelle-scroll' }, h('table', { class: 'tabelle' }, h('tbody', {}, zeilen))),
    meldung,
    h('h3', {}, 'Gesamte Preisliste'),
    zentralAktiv()
      ? h('p', { class: 'erklaerung' }, 'Alle Änderungen gelten sofort für alle Geräte der Filiale. Die JSON-Datei ist eine Sicherungskopie der gesamten Liste.')
      : h('p', { class: 'erklaerung' },
        'Änderungen werden nur auf diesem Gerät gespeichert. Damit alle Geräte der Filiale dieselben Preise nutzen, die JSON-Datei herunterladen und im Repository unter ',
        h('code', {}, `data/filialen/${fid}.json`), ' ersetzen.'),
    zentralAktiv() && (ctx.daten.version ?? 0) < (ctx.standardVersion ?? 0) && h('p', { class: 'warnung' },
      'Im Repository gibt es eine neuere Standardliste (z. B. neue Kategorien). Übernehmen ersetzt die zentrale Liste.'),
    h('div', { class: 'aktionen' },
      h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => download(`${fid}.json`, JSON.stringify(d, null, 2) + '\n', 'application/json') }, 'JSON herunterladen'),
      h('button', { type: 'button', class: 'knopf knopf-leise', onclick: async (e) => {
        // Zweistufig im Knopf selbst bestätigen statt confirm(), das nicht überall angezeigt wird.
        const knopf = e.currentTarget;
        if (!knopf.dataset.bestaetigen) {
          knopf.dataset.bestaetigen = '1';
          const vorher = knopf.textContent;
          knopf.textContent = zentralAktiv() ? 'Wirklich für alle Geräte ersetzen? Nochmal tippen' : 'Wirklich verwerfen? Nochmal tippen';
          setTimeout(() => { delete knopf.dataset.bestaetigen; knopf.textContent = vorher; }, 5000);
          return;
        }
        ctx.daten = await ladeStandardDaten(fid);
        if (zentralAktiv()) speichern();
        else { verwerfeLokaleAenderungen(fid); ctx.quelle = 'standard'; }
        neuZeichnen();
      } }, zentralAktiv() ? 'Standardliste übernehmen' : 'Änderungen verwerfen')),
  ];
}
