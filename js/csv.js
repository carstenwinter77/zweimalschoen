// CSV-Import/-Export, kompatibel mit deutschem Excel (Semikolon, Dezimalkomma, UTF-8 mit BOM).
import { normalisiere } from './pricing.js';

export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const ersteZeile = text.split(/\r?\n/, 1)[0] ?? '';
  const trenner = [';', '\t', ','].reduce((best, t) =>
    ersteZeile.split(t).length > ersteZeile.split(best).length ? t : best, ';');

  const zeilen = [];
  let zeile = [];
  let feld = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { feld += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else feld += c;
    } else if (c === '"') inQuotes = true;
    else if (c === trenner) { zeile.push(feld.trim()); feld = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      zeile.push(feld.trim()); feld = '';
      if (zeile.some((f) => f !== '')) zeilen.push(zeile);
      zeile = [];
    } else feld += c;
  }
  zeile.push(feld.trim());
  if (zeile.some((f) => f !== '')) zeilen.push(zeile);
  return zeilen;
}

export function toCSV(zeilen) {
  const esc = (v) => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + zeilen.map((z) => z.map(esc).join(';')).join('\r\n') + '\r\n';
}

export function zahl(text) {
  if (text == null || text === '') return NaN;
  const s = String(text).replace(/[€\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return Number(s);
}

export function slug(text) {
  return normalisiere(text).slice(0, 40) || `id-${Date.now()}`;
}

const ja = (v) => /^(ja|x|1|true|wahr)$/i.test(String(v).trim());

function findeId(list, wert) {
  const n = normalisiere(wert);
  return list.find((x) => normalisiere(x.id) === n || normalisiere(x.name) === n)?.id;
}

/** Tabellen, die per CSV importiert und exportiert werden können. */
export const TABELLEN = {
  marken: {
    titel: 'Marken',
    kopf: ['Marke', 'Stufe', 'Häufig'],
    export: (d) => d.marken.map((m) => [m.name, d.stufen.find((s) => s.id === m.stufe)?.name ?? m.stufe, m.haeufig ? 'ja' : '']),
    import(d, zeilen) {
      const fehler = [];
      const marken = [];
      zeilen.forEach((z, i) => {
        const [name, stufeText, haeufig] = z;
        if (!name) return;
        const stufe = findeId(d.stufen, stufeText);
        if (!stufe) { fehler.push(`Zeile ${i + 2}: Stufe "${stufeText}" unbekannt`); return; }
        const alt = d.marken.find((m) => normalisiere(m.name) === normalisiere(name));
        marken.push({ id: alt?.id ?? slug(name), name, stufe, haeufig: ja(haeufig) });
      });
      return { daten: { ...d, marken }, fehler, anzahl: marken.length };
    },
  },
  grundpreise: {
    titel: 'Arten und Grundpreise',
    kopf: ['Kategorie', 'Art', 'Grundpreis', 'Typische Materialien'],
    export: (d) => d.kategorien.flatMap((k) => (k.arten ?? []).map((a) => [k.name, a.name.replace(/\u00ad/g, ''), a.grundpreis,
      (a.materialien ?? []).map((id) => d.materialien.find((m) => m.id === id)?.name ?? id).join(', ')])),
    import(d, zeilen) {
      const fehler = [];
      // Kategorien bleiben erhalten (Icons, Reihenfolge), ihre Arten werden aus der Datei neu aufgebaut.
      const kategorien = d.kategorien.map((k) => ({ ...k, arten: [] }));
      let anzahl = 0;
      zeilen.forEach((z, i) => {
        const [katText, artName, preisText, matText] = z;
        if (!katText || !artName) return;
        const preis = zahl(preisText);
        if (!Number.isFinite(preis)) { fehler.push(`Zeile ${i + 2}: Grundpreis "${preisText}" ungültig`); return; }
        let kat = kategorien.find((k) => normalisiere(k.name) === normalisiere(katText) || k.id === katText);
        if (!kat) {
          kat = { id: slug(katText), name: katText, icon: '🏷️', arten: [] };
          kategorien.push(kat);
        }
        const alt = d.kategorien.find((k) => k.id === kat.id)?.arten?.find((a) => normalisiere(a.name) === normalisiere(artName));
        const materialien = [];
        for (const n of String(matText ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
          const id = findeId(d.materialien, n);
          if (id) materialien.push(id);
          else fehler.push(`Zeile ${i + 2}: Material "${n}" unbekannt, bitte erst bei den Materialaufschlägen anlegen`);
        }
        // Name mit Trennstellen und Bild der bestehenden Art behalten.
        kat.arten.push({ id: alt?.id ?? slug(artName), name: alt?.name ?? artName, ...(alt?.icon ? { icon: alt.icon } : {}), grundpreis: preis, materialien });
        anzahl++;
      });
      const leer = kategorien.filter((k) => !k.arten.length);
      if (anzahl && leer.length) fehler.push(`Ohne Arten und daher ausgeblendet: ${leer.map((k) => k.name).join(', ')}`);
      return { daten: { ...d, kategorien: anzahl ? kategorien.filter((k) => k.arten.length) : d.kategorien }, fehler, anzahl };
    },
  },
  stufen: prozentTabelle('stufen', 'Preisstufen der Marken', 'Stufe', false),
  produkte: {
    titel: 'Feste Preise (Marke + Produkt)',
    kopf: ['Marke', 'Kategorie', 'Produkt', 'Preis'],
    export: (d) => d.produkte.map((p) => [
      d.marken.find((m) => m.id === p.marke)?.name ?? p.marke,
      d.kategorien.find((k) => k.id === p.kategorie)?.name ?? p.kategorie,
      p.name, p.preis]),
    import(d, zeilen) {
      const fehler = [];
      const produkte = [];
      zeilen.forEach((z, i) => {
        const [markeText, katText, name, preisText] = z;
        if (!name) return;
        const marke = findeId(d.marken, markeText);
        const kategorie = findeId(d.kategorien, katText);
        const preis = zahl(preisText);
        if (!marke) fehler.push(`Zeile ${i + 2}: Marke "${markeText}" fehlt in der Markenliste`);
        else if (!kategorie) fehler.push(`Zeile ${i + 2}: Kategorie "${katText}" unbekannt`);
        else if (!Number.isFinite(preis)) fehler.push(`Zeile ${i + 2}: Preis "${preisText}" ungültig`);
        else {
          const alt = d.produkte.find((p) => p.marke === marke && normalisiere(p.name) === normalisiere(name));
          produkte.push({ id: alt?.id ?? slug(`${marke}-${name}`), marke, kategorie, name, preis });
        }
      });
      return { daten: { ...d, produkte }, fehler, anzahl: produkte.length };
    },
  },
  materialien: prozentTabelle('materialien', 'Materialaufschläge', 'Material', true),
  zustaende: faktorTabelle('zustaende', 'Zustände', 'Zustand'),
};

/** Tabelle mit Aufschlag in Prozent (nur Aufschläge, keine Abzüge). */
function prozentTabelle(schluessel, titel, spalte, neueErlaubt) {
  return {
    titel,
    kopf: [spalte, 'Aufschlag %'],
    export: (d) => d[schluessel].map((x) => [x.name, x.aufschlag ?? 0]),
    import(d, zeilen) {
      const fehler = [];
      const liste = neueErlaubt ? [] : d[schluessel].map((x) => ({ ...x }));
      let anzahl = 0;
      zeilen.forEach((z, i) => {
        if (!z[0]) return;
        const aufschlag = zahl(String(z[1] ?? '').replace('%', '').replace('+', ''));
        if (!Number.isFinite(aufschlag) || aufschlag < 0) { fehler.push(`Zeile ${i + 2}: Aufschlag "${z[1]}" ungültig (nur 0 oder mehr)`); return; }
        const alt = d[schluessel].find((x) => normalisiere(x.name) === normalisiere(z[0]) || x.id === z[0]);
        if (neueErlaubt) liste.push({ ...alt, id: alt?.id ?? slug(z[0]), name: z[0], aufschlag });
        else if (alt) liste.find((x) => x.id === alt.id).aufschlag = aufschlag;
        else { fehler.push(`Zeile ${i + 2}: Stufe "${z[0]}" unbekannt`); return; }
        anzahl++;
      });
      return { daten: { ...d, [schluessel]: liste }, fehler, anzahl };
    },
  };
}

function faktorTabelle(schluessel, titel, spalte) {
  return {
    titel,
    kopf: [spalte, 'Faktor'],
    export: (d) => d[schluessel].map((x) => [x.name, x.faktor]),
    import(d, zeilen) {
      const fehler = [];
      const liste = [];
      zeilen.forEach((z, i) => {
        if (!z[0]) return;
        const faktor = zahl(z[1]);
        if (!Number.isFinite(faktor) || faktor <= 0) { fehler.push(`Zeile ${i + 2}: Faktor "${z[1]}" ungültig`); return; }
        const alt = d[schluessel].find((x) => normalisiere(x.name) === normalisiere(z[0]));
        liste.push({ ...alt, id: alt?.id ?? slug(z[0]), name: z[0], faktor });
      });
      return { daten: { ...d, [schluessel]: liste }, fehler, anzahl: liste.length };
    },
  };
}

export function kopfFuer(tabelle, daten) {
  return typeof tabelle.kopf === 'function' ? tabelle.kopf(daten) : tabelle.kopf;
}

/** Importiert CSV-Text in eine Tabelle. Die erste Zeile ist immer die Kopfzeile. */
export function importiere(daten, tabellenName, csvText) {
  const tabelle = TABELLEN[tabellenName];
  const [kopf, ...zeilen] = parseCSV(csvText);
  if (!kopf) return { daten, fehler: ['Die Datei ist leer.'], anzahl: 0 };
  return tabelle.import(daten, zeilen, kopf);
}

export function exportiere(daten, tabellenName) {
  const tabelle = TABELLEN[tabellenName];
  return toCSV([kopfFuer(tabelle, daten), ...tabelle.export(daten)]);
}
