// Prüft, ob eine Preisliste (data/preisliste.json) vollständig ist und sich damit rechnen lässt.
// Genutzt beim Laden (eine kaputte Liste wird nicht übernommen), beim Speichern und beim Wiederherstellen.
// speichern.php prüft auf dem Webspace dieselben Regeln (Funktion pruefePreisliste). Bei Änderungen beide anpassen.

const istText = (x) => typeof x === 'string' && x.trim() !== '';
const istZahl = (x) => typeof x === 'number' && Number.isFinite(x);
const leer = (x) => x === undefined || x === null;

/**
 * Liefert eine Liste verständlicher Probleme. Leere Liste = die Preisliste ist in Ordnung.
 * Es werden höchstens `max` Probleme genannt.
 */
export function pruefePreisliste(x, max = 8) {
  const p = [];
  const melde = (text) => { if (p.length < max) p.push(text); };
  if (!x || typeof x !== 'object' || Array.isArray(x)) return ['Die Datei ist keine Preisliste.'];

  // Kleidungsstücke
  if (!Array.isArray(x.teile) || x.teile.length === 0) melde('Es fehlen die Kleidungsstücke mit ihren Grundpreisen.');
  else {
    const ids = new Set();
    x.teile.forEach((t, i) => {
      const wer = t && istText(t.name) ? `„${t.name}“` : `Kleidungsstück Nr. ${i + 1}`;
      if (!t || typeof t !== 'object') { melde(`${wer} ist leer.`); return; }
      if (!istText(t.id)) melde(`${wer} hat keine Kennung (id).`);
      else if (ids.has(t.id)) melde(`${wer}: Die Kennung „${t.id}“ gibt es doppelt.`);
      else ids.add(t.id);
      if (!istText(t.name)) melde(`${wer} hat keinen Namen.`);
      if (!istZahl(t.von) || t.von < 0) melde(`${wer} hat keinen gültigen Grundpreis.`);
      if (!leer(t.bis) && (!istZahl(t.bis) || (istZahl(t.von) && t.bis < t.von))) melde(`${wer}: Der „bis“-Preis muss eine Zahl und mindestens so hoch wie der Grundpreis sein.`);
      if (!istText(t.bereich)) melde(`${wer} hat keinen Bereich (Kategorie A–Z, Vintage oder Textil).`);
      if (!leer(t.auch) && !(Array.isArray(t.auch) && t.auch.every((n) => typeof n === 'string'))) melde(`${wer}: Die anderen Namen sind ungültig.`);
    });
  }

  // Marken
  if (!Array.isArray(x.marken)) melde('Es fehlt die Markenliste.');
  else {
    x.marken.forEach((m, i) => {
      const wer = m && istText(m.name) ? `Marke „${m.name}“` : `Marke Nr. ${i + 1}`;
      if (!m || typeof m !== 'object') { melde(`${wer} ist leer.`); return; }
      if (!istText(m.id)) melde(`${wer} hat keine Kennung (id).`);
      if (!istText(m.name)) melde(`${wer} hat keinen Namen.`);
      if (!leer(m.aufschlag)) {
        const a = m.aufschlag;
        if (typeof a !== 'object' || !istZahl(a.von) || a.von < 0) melde(`${wer} hat keinen gültigen Aufschlag.`);
        else if (!leer(a.bis) && (!istZahl(a.bis) || a.bis < a.von)) melde(`${wer}: Der „bis“-Aufschlag muss mindestens so hoch wie der Aufschlag sein.`);
      }
      if (!leer(m.auch) && !(Array.isArray(m.auch) && m.auch.every((n) => typeof n === 'string'))) melde(`${wer}: Die Zweitnamen sind ungültig.`);
    });
  }

  // Materialien
  if (!Array.isArray(x.materialien)) melde('Es fehlt die Liste der Materialien.');
  else {
    x.materialien.forEach((m, i) => {
      const wer = m && istText(m.name) ? `Material „${m.name}“` : `Material Nr. ${i + 1}`;
      if (!m || typeof m !== 'object' || !istText(m.id) || !istText(m.name)) melde(`${wer} ist unvollständig.`);
      else if (!istZahl(m.aufschlag) || m.aufschlag < 0) melde(`${wer} hat keinen gültigen Aufschlag.`);
    });
  }

  // Regeln
  const r = x.regeln;
  if (!r || typeof r !== 'object' || Array.isArray(r)) melde('Es fehlen die Regeln (halbe Marke, Runden).');
  else {
    if (!istZahl(r.vollerMarkenaufschlagAb) || r.vollerMarkenaufschlagAb < 0) melde('Regeln: „Volle Marke ab Grundpreis“ fehlt oder ist keine Zahl.');
    if (!istZahl(r.halberFaktor) || r.halberFaktor < 0 || r.halberFaktor > 1) melde('Regeln: Der Anteil für die halbe Marke muss zwischen 0 und 100 % liegen.');
    if (!leer(r.rundung) && (!istZahl(r.rundung) || r.rundung <= 0 || r.rundung > 10)) melde('Regeln: „Runden auf“ muss größer als 0 € und höchstens 10 € sein.');
    if (!leer(r.neuwareAnteil) && (!istZahl(r.neuwareAnteil) || r.neuwareAnteil <= 0 || r.neuwareAnteil > 100)) melde('Regeln: Der Anteil vom Neupreis muss zwischen 0 und 100 % liegen.');
  }

  // Bereiche und Oberkategorien
  if (!Array.isArray(x.bereiche) || !x.bereiche.every((b) => b && istText(b.id) && istText(b.name))) melde('Es fehlen die Bereiche (Kategorie A–Z, Vintage, Textil).');
  if (!leer(x.oberkategorien)) {
    if (!Array.isArray(x.oberkategorien)) melde('Die Oberkategorien sind ungültig.');
    else x.oberkategorien.forEach((o, i) => {
      if (!o || !istText(o.id) || !istText(o.name) || !Array.isArray(o.teile)) melde(`Oberkategorie ${o && istText(o.name) ? `„${o.name}“` : `Nr. ${i + 1}`} ist unvollständig.`);
    });
  }
  return p;
}

export const istGueltigePreisliste = (x) => pruefePreisliste(x, 1).length === 0;
