// Reine Preislogik ohne DOM, damit sie auch in Tests (Node) läuft.

/** Rundet einen Betrag nach den Rundungsregeln der Filiale auf "Ladenpreise". */
export function roundPrice(value, rules, mindestpreis = 0) {
  const regel = rules.find((r) => r.bis == null || value <= r.bis) ?? rules[rules.length - 1];
  const schritt = regel?.schritt || 0.5;
  const gerundet = Math.round(value / schritt) * schritt;
  // Gegen Gleitkomma-Artefakte (z. B. 7.499999) auf Cent runden.
  return Math.max(mindestpreis, Math.round(gerundet * 100) / 100);
}

export function formatEuro(value) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(value);
}

export function formatFaktor(faktor) {
  const prozent = Math.round((faktor - 1) * 100);
  if (prozent === 0) return '±0 %';
  return `${prozent > 0 ? '+' : '−'}${Math.abs(prozent)} %`;
}

export function formatAufschlag(prozent) {
  const p = Math.round(prozent * 10) / 10;
  return p ? `+${String(p).replace('.', ',')} %` : '±0 %';
}

const byId = (list, id) => list.find((x) => x.id === id);

/**
 * Ermittelt die Preisstufe für eine Auswahl.
 * Reihenfolge: gewählte Marke → manuell gewählte Stufe → Standardstufe für unbekannte Marken.
 */
/** Anteil vom Neupreis als Faktor. 33,33 % gilt als genau ein Drittel. */
export function neupreisFaktor(anteil) {
  return Math.abs(anteil - 100 / 3) < 0.05 ? 1 / 3 : anteil / 100;
}

/** "1/3" für ein Drittel, sonst "25 %". */
export function formatAnteil(anteil) {
  if (Math.abs(anteil - 100 / 3) < 0.05) return '1/3';
  return `${String(Math.round(anteil * 100) / 100).replace('.', ',')} %`;
}

export function stufeFuer(data, auswahl) {
  const marke = auswahl.marke ? byId(data.marken, auswahl.marke) : null;
  const stufeId = marke?.stufe ?? auswahl.stufe ?? data.einstellungen.unbekannteMarkeStufe;
  return byId(data.stufen, stufeId) ?? data.stufen[0];
}

/** Feste Produkte für eine Marke in einer Kategorie (z. B. "Levi's 501"). */
export function produkteFuer(data, markeId, kategorieId) {
  if (!markeId) return [];
  return data.produkte.filter((p) => p.marke === markeId && p.kategorie === kategorieId);
}

/** Summe der eingegebenen Materialanteile in Prozent (höchstens 100). */
export function anteilSumme(anteile = {}) {
  return Object.values(anteile).reduce((s, v) => s + (Number(v) || 0), 0);
}

/**
 * Materialaufschlag in Prozent, gewichtet nach Anteil.
 * Beispiel: 90 % Wolle (+20 %) → +18 %. Der Rest (Baumwolle, Synthetik …) bringt keinen Aufschlag.
 */
export function materialAufschlag(data, anteile = {}) {
  let summe = 0;
  const teile = [];
  for (const [id, anteil] of Object.entries(anteile)) {
    const m = byId(data.materialien, id);
    if (!m || !anteil) continue;
    const beitrag = (anteil / 100) * (m.aufschlag || 0);
    summe += beitrag;
    teile.push({ material: m, anteil, beitrag });
  }
  return { prozent: summe, teile };
}

/**
 * Berechnet den Endpreis.
 * auswahl = { kategorie, art, marke?, stufe?, produkt?, materialien?: { id: anteil }, zustand }
 *
 * Preis = Grundpreis der Art × (1 + Markenaufschlag % + Materialaufschlag %) × Zustandsfaktor, gerundet.
 * Günstige Marken und einfache Materialien bekommen keinen Abzug, nur teurere bekommen Aufschläge.
 * Ein fester Listenpreis (Marke + Modell) ersetzt Grundpreis und Aufschläge, der Zustand gilt weiter.
 */
export function berechnePreis(data, auswahl) {
  const kategorie = byId(data.kategorien, auswahl.kategorie);
  if (!kategorie && !(Number(auswahl.neupreis) > 0)) throw new Error(`Unbekannte Kategorie: ${auswahl.kategorie}`);
  const art = byId(kategorie?.arten ?? [], auswahl.art);
  const stufe = stufeFuer(data, auswahl);
  const marke = auswahl.marke ? byId(data.marken, auswahl.marke) : null;
  const produkt = auswahl.produkt ? byId(data.produkte, auswahl.produkt) : null;
  const zustand = byId(data.zustaende, auswahl.zustand) ?? { name: 'Keine Angabe', faktor: 1 };

  const posten = [];
  const hinweise = [];
  let rohwert;

  const neupreis = Number(auswahl.neupreis) > 0 ? Number(auswahl.neupreis) : null;

  if (neupreis) {
    // Neupreis bekannt (Preisschild) oder über Google Lens gefunden: Gebrauchtpreis ist ein fester Anteil davon.
    // Marken- und Materialaufschläge stecken schon im Neupreis.
    const anteil = data.einstellungen.neupreisAnteil ?? 100 / 3;
    const quelle = auswahl.neupreisQuelle === 'lens' ? 'Neupreis laut Google Lens' : 'Neupreis';
    posten.push({ label: quelle, wert: formatEuro(neupreis) });
    rohwert = neupreis * neupreisFaktor(anteil);
    posten.push({ label: `Davon ${formatAnteil(anteil)} als Gebrauchtpreis`, wert: formatEuro(rohwert) });
  } else if (produkt) {
    posten.push({ label: `Fester Listenpreis: ${marke?.name ?? ''} ${produkt.name}`.trim(), wert: formatEuro(produkt.preis) });
    rohwert = produkt.preis;
  } else {
    if (!art) throw new Error(`Unbekannte Art: ${auswahl.art}`);
    const basis = art.grundpreis;
    posten.push({ label: `Grundpreis ${art.name}`, wert: formatEuro(basis) });
    const markenProzent = stufe.aufschlag || 0;
    if (markenProzent) posten.push({ label: `Marke: Stufe ${stufe.name}`, wert: formatAufschlag(markenProzent) });
    const mat = materialAufschlag(data, auswahl.materialien);
    for (const t of mat.teile) {
      if (t.beitrag) posten.push({ label: `Material: ${t.anteil} % ${t.material.name}`, wert: formatAufschlag(t.beitrag) });
    }
    rohwert = basis * (1 + (markenProzent + mat.prozent) / 100);
    if (markenProzent || mat.prozent) posten.push({ label: 'Mit Aufschlägen', wert: formatEuro(rohwert) });
  }

  if (zustand.faktor !== 1) {
    posten.push({ label: `Zustand: ${zustand.name}`, wert: formatFaktor(zustand.faktor) });
  }
  rohwert *= zustand.faktor;
  const preis = roundPrice(rohwert, data.einstellungen.rundung, data.einstellungen.mindestpreis);
  if (Math.abs(preis - rohwert) >= 0.005) {
    posten.push({ label: `Gerundet von ${formatEuro(rohwert)}`, wert: formatEuro(preis) });
  }

  if (neupreis && auswahl.neupreisQuelle === 'lens') hinweise.push('Preis aus dem Neupreis berechnet. Bitte kurz prüfen, ob der Treffer bei Google Lens wirklich dasselbe Teil ist.');
  if (stufe.pruefen && !neupreis) hinweise.push('Luxusmarke: Bitte Echtheit prüfen und im Zweifel die Filialleitung fragen.');
  if (!marke && !auswahl.stufe && !produkt && !neupreis) hinweise.push('Marke unbekannt, daher ohne Markenaufschlag berechnet.');

  return { preis, rohwert, stufe, art, posten, hinweise };
}

/** Normalisiert Text für die Markensuche ("Marc O'Polo" ≈ "marcopolo", "Hermès" ≈ "hermes"). */
export function normalisiere(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/&/g, 'und')
    .replace(/[^a-z0-9]/g, '');
}

export function sucheMarken(marken, suchtext) {
  const q = normalisiere(suchtext);
  if (!q) return [];
  return marken
    .filter((m) => normalisiere(m.name).includes(q))
    .sort((a, b) => {
      const aStart = normalisiere(a.name).startsWith(q) ? 0 : 1;
      const bStart = normalisiere(b.name).startsWith(q) ? 0 : 1;
      return aStart - bStart || a.name.localeCompare(b.name, 'de');
    });
}

/** Typische Aufschlag-Materialien für eine Art (wahrscheinlichste zuerst). Ohne Angabe: alle. */
export function materialienFuer(data, kategorieId, artId) {
  const kat = data.kategorien.find((k) => k.id === kategorieId);
  const art = kat?.arten?.find((a) => a.id === artId);
  const ids = art?.materialien ?? kat?.materialien;
  if (!Array.isArray(ids)) return data.materialien;
  return ids.map((id) => data.materialien.find((m) => m.id === id)).filter(Boolean);
}

/** Anfangsbuchstabe für die A–Z-Leiste: Umlaute zählen zum Grundbuchstaben, Sonderzeichen und Ziffern zu "#". */
export function buchstabe(name) {
  const c = normalisiere(String(name).replace(/^[^\p{L}\p{N}]+/u, '')).charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}
