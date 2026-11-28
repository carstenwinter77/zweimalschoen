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

const byId = (list, id) => list.find((x) => x.id === id);

/**
 * Ermittelt die Preisstufe für eine Auswahl.
 * Reihenfolge: gewählte Marke → manuell gewählte Stufe → Standardstufe für unbekannte Marken.
 */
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

/**
 * Berechnet den Endpreis.
 * auswahl = { kategorie, marke?, stufe?, produkt?, material?, zustand }
 * Rückgabe: { preis, rohwert, posten: [{ label, wert }], hinweise: [] }
 */
export function berechnePreis(data, auswahl) {
  const kategorie = byId(data.kategorien, auswahl.kategorie);
  if (!kategorie) throw new Error(`Unbekannte Kategorie: ${auswahl.kategorie}`);
  const stufe = stufeFuer(data, auswahl);
  const marke = auswahl.marke ? byId(data.marken, auswahl.marke) : null;
  const produkt = auswahl.produkt ? byId(data.produkte, auswahl.produkt) : null;
  const material = byId(data.materialien, auswahl.material) ?? { name: 'Keine Angabe', faktor: 1 };
  const zustand = byId(data.zustaende, auswahl.zustand) ?? { name: 'Keine Angabe', faktor: 1 };

  const posten = [];
  const hinweise = [];
  let basis;

  if (produkt) {
    // Fester Preis aus der Liste hat Vorrang vor Grundpreis und Material.
    basis = produkt.preis;
    posten.push({ label: `Fester Listenpreis: ${marke?.name ?? ''} ${produkt.name}`.trim(), wert: formatEuro(basis) });
  } else {
    basis = kategorie.grundpreise?.[stufe.id];
    if (basis == null) throw new Error(`Kein Grundpreis für ${kategorie.name} / ${stufe.name}`);
    posten.push({ label: `Grundpreis ${kategorie.name} · ${stufe.name}`, wert: formatEuro(basis) });
    if (material.faktor !== 1) {
      posten.push({ label: `Material: ${material.name}`, wert: formatFaktor(material.faktor) });
    }
  }

  const materialFaktor = produkt ? 1 : material.faktor;
  if (zustand.faktor !== 1) {
    posten.push({ label: `Zustand: ${zustand.name}`, wert: formatFaktor(zustand.faktor) });
  }

  const rohwert = basis * materialFaktor * zustand.faktor;
  const preis = roundPrice(rohwert, data.einstellungen.rundung, data.einstellungen.mindestpreis);
  if (Math.abs(preis - rohwert) >= 0.005) {
    posten.push({ label: `Gerundet von ${formatEuro(rohwert)}`, wert: formatEuro(preis) });
  }

  if (stufe.pruefen) hinweise.push('Luxusmarke: Bitte Echtheit prüfen und im Zweifel die Filialleitung fragen.');
  if (!marke && !auswahl.stufe) hinweise.push('Marke unbekannt, daher wurde die Standardstufe verwendet.');

  return { preis, rohwert, stufe, posten, hinweise };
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
