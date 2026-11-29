// Bewährte Methode: Preisberechnung wie im Ordner der Filialen (Preisliste 14.03.2025, Marken 03/2025).
//
// Preis = Grundpreis des Teils + Markenaufschlag in Euro + Materialaufschlag in Euro.
// - Voller Markenaufschlag ab 10 € Grundpreis, darunter der halbe.
// - Bei Strick und Sweatshirts/Hoodies immer nur der halbe Markenaufschlag.
// - „A“ (Absprache): kein Aufschlag, stattdessen Hinweis, den Preis mit Google Lens zu prüfen.
// - Materialaufschlag gilt bei 100 %, bei weniger anteilig (50 % Wolle = halber Aufschlag).
// - Spannen und „ab“-Preise werden als Spanne gezeigt, entschieden wird im Laden.
// - Kein Zustand.
import { normalisiere } from './pricing.js';

const rund = (wert, schritt) => Math.round(wert / schritt) * schritt;

/** Markenaufschlag für einen Grundpreis (einen Wert, nicht die Spanne). */
export function markenFaktor(teil, grundpreis, regeln) {
  if (teil.halbeMarke) return regeln.halberFaktor;
  return grundpreis >= regeln.vollerMarkenaufschlagAb ? 1 : regeln.halberFaktor;
}

/** Summe der Materialaufschläge in Euro, anteilig. materialien: { id: anteil in % } */
export function materialEuro(daten, materialien = {}) {
  let summe = 0;
  const posten = [];
  for (const [id, anteil] of Object.entries(materialien)) {
    const m = daten.materialien.find((x) => x.id === id);
    if (!m || !(anteil > 0)) continue;
    const betrag = (m.aufschlag * Math.min(anteil, 100)) / 100;
    summe += betrag;
    posten.push({ label: `${anteil} % ${m.name}${anteil < 100 ? ` (${anteil} % von ${euro(m.aufschlag)})` : ''}`, betrag });
  }
  return { summe, posten };
}

const euro = (z) => `${z.toFixed(2).replace('.', ',')} €`;

/**
 * Berechnet den Preis. auswahl: { teil, marke (Objekt oder null), materialien }
 * Liefert { von, bis, ab, posten: [{label, wert}], hinweise: [] }.
 */
export function berechneOrdnerPreis(daten, { teil, marke = null, materialien = {} }) {
  const regeln = daten.regeln;
  const posten = [];
  const hinweise = [];
  const grundVon = teil.von;
  const grundBis = teil.bis ?? teil.von;
  posten.push({ art: 'grund', betrag: grundVon, label: `Grundpreis ${teil.name}`, wert: spanne(grundVon, teil.bis, teil.ab) });

  let markeVon = 0;
  let markeBis = 0;
  let ab = !!teil.ab;
  if (marke?.absprache) {
    posten.push({ art: 'marke', betrag: 0, label: `Marke ${marke.name}`, wert: 'Absprache' });
    hinweise.push(`${marke.name} steht in der Liste mit „A“ = Absprache. Prüfe den Preis mit Google Lens und/oder sprich mit einer Kollegin, wenn du dir nicht sicher bist.`);
  } else if (marke?.aufschlag) {
    const a = marke.aufschlag;
    const fVon = markenFaktor(teil, grundVon, regeln);
    const fBis = markenFaktor(teil, grundBis, regeln);
    markeVon = a.von * fVon;
    markeBis = (a.bis ?? a.von) * fBis;
    if (a.ab) ab = true;
    const grund = teil.halbeMarke ? 'halb, bei Strick und Sweatshirts/Hoodies immer'
      : fVon === 1 && fBis === 1 ? 'voll, Grundpreis ab 10 €'
        : fVon < 1 && fBis < 1 ? 'halb, Grundpreis unter 10 €' : 'halb unter 10 €, voll ab 10 €';
    posten.push({ art: 'marke', betrag: markeVon, label: `Marke ${marke.name} (${spanne(a.von, a.bis, a.ab, '+')}, ${grund})`, wert: spanne(markeVon, markeBis === markeVon ? null : markeBis, a.ab, '+') });
  }

  const mat = materialEuro(daten, materialien);
  for (const p of mat.posten) posten.push({ art: 'material', betrag: p.betrag, label: `Material ${p.label}`, wert: `+${euro(p.betrag)}` });

  const schritt = regeln.rundung ?? 0.5;
  const rohVon = grundVon + markeVon + mat.summe;
  const rohBis = grundBis + markeBis + mat.summe;
  const von = rund(rohVon, schritt);
  const bis = rund(rohBis, schritt);
  if (Math.abs(von - rohVon) > 0.004 || Math.abs(bis - rohBis) > 0.004) {
    posten.push({ art: 'rundung', betrag: von - rohVon, label: `Gerundet auf ${euro(schritt)}`, wert: spanne(von, bis === von ? null : bis, false) });
  }
  if (teil.bereich === 'vintage') hinweise.push(daten.hinweise?.vintage ?? '');
  if (teil.bis != null || ab) hinweise.push('Spanne: Den genauen Preis bitte nach Zustand und Eindruck selbst festlegen.');
  return { von, bis: bis === von ? null : bis, ab, posten, hinweise: hinweise.filter(Boolean) };
}

/** „14,00 – 18,00 €“, „ab 24,00 €“ oder „7,00 €“. */
export function spanne(von, bis = null, ab = false, vorzeichen = '') {
  const t = (z) => `${vorzeichen}${z.toFixed(2).replace('.', ',')}`;
  if (bis != null && bis !== von) return `${ab ? 'ab ' : ''}${t(von)} – ${t(bis)} €`;
  return `${ab ? 'ab ' : ''}${t(von)} €`;
}

/** Anteil vom Neupreis in % (Neuware mit Etikett und Google Lens). Vorgabe 1/3, in der Preisliste änderbar. */
export const DRITTEL = 100 / 3;
export function neuwareAnteil(daten) {
  const a = Number(daten?.regeln?.neuwareAnteil);
  return Number.isFinite(a) && a > 0 && a <= 100 ? a : DRITTEL;
}
export const istDrittel = (anteil) => Math.abs(anteil - DRITTEL) < 0.05;
/** „1/3“ oder „35 %“ */
export function anteilText(daten) {
  const a = neuwareAnteil(daten);
  return istDrittel(a) ? '1/3' : `${String(Math.round(a * 10) / 10).replace('.', ',')} %`;
}

/** Mindestpreis bei Neuware und Google Lens (Carsten 29.11.2026): Ein Neupreis bis 1,49 € ergäbe sonst 0,00 €. */
export const MINDESTPREIS = 0.5;

/**
 * Neuware mit Etikett und Google Lens: eingestellter Anteil vom Neupreis (Vorgabe 1/3), auf 0,50 € abgerundet,
 * mindestens 0,50 €. Greift der Mindestpreis, ist zusätzlich mindest: true gesetzt.
 */
export function neuwarePreis(daten, neupreis) {
  const preis = Math.floor((neupreis * neuwareAnteil(daten)) / 100 / 0.5 + 1e-9) * 0.5;
  return neupreis > 0 && preis < MINDESTPREIS ? { preis: MINDESTPREIS, mindest: true } : { preis };
}

export function sucheOrdner(liste, text) {
  const n = normalisiere(text);
  if (!n) return liste;
  return liste
    .map((x) => {
      const name = normalisiere(x.name);
      const rang = name.startsWith(n) ? 0 : name.split(/\s+/).some((w) => w.startsWith(n)) ? 1 : name.includes(n) ? 2 : -1;
      return { x, rang };
    })
    .filter((t) => t.rang >= 0)
    .sort((a, b) => a.rang - b.rang || a.x.name.localeCompare(b.x.name, 'de'))
    .map((t) => t.x);
}
