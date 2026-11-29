// Zeitfenster der Saison-Animationen (Carsten 29.11.2026). Reihenfolge = Vorrang: besondere Tage zuerst.
// In den Einstellungen lässt sich jede Animation abschalten oder mit eigenem Zeitraum (TT.MM. bis TT.MM.) versehen.
// Advent, Fasching und Ostern rechnet die App jedes Jahr selbst aus, solange kein eigener Zeitraum gesetzt ist.

export const ZEITEN = [
  { id: 'silvester', name: 'Silvester', symbol: '🥂', bild: 'Feuerwerk', von: '12-31', bis: '12-31' },
  { id: 'neujahr', name: 'Neujahr', symbol: '🍀', bild: 'Feuerwerk, Glücksbringer und Neujahrswünsche', von: '01-01', bis: '01-06' },
  { id: 'weihnachten', name: 'Weihnachtszeit', symbol: '🎄', bild: 'Tannenzweige und lila Kugeln', auto: '1. Advent bis 6. Januar' },
  { id: 'ostern', name: 'Ostern', symbol: '🐣', bild: 'Ostereier, Küken und Hasen', auto: 'Palmsonntag bis Ostermontag' },
  { id: 'fasching', name: 'Fasching', symbol: '🎭', bild: 'Konfetti und Masken', auto: 'Weiberfastnacht bis Aschermittwoch' },
  { id: 'valentin', name: 'Valentinstag', symbol: '💕', bild: 'aufsteigende Herzen', von: '02-14', bis: '02-14' },
  { id: 'halloween', name: 'Halloween', symbol: '🎃', bild: 'Fledermäuse und Kürbisse', von: '10-24', bis: '10-31' },
  { id: 'herbst', name: 'Herbst', symbol: '🍂', bild: 'Herbstblätter', von: '10-01', bis: '11-30' },
  { id: 'winter', name: 'Winter', symbol: '⛄', bild: 'leiser Schneefall', von: '01-07', bis: '02-29' },
  { id: 'fruehling', name: 'Frühling', symbol: '🌸', bild: 'Blüten und Schmetterlinge', von: '03-01', bis: '05-31' },
  { id: 'sommer', name: 'Sommer', symbol: '☀️', bild: 'Seifenblasen und Sonne', von: '06-01', bis: '08-31' },
  { id: 'spaetsommer', name: 'Spätsommer', symbol: '🌻', bild: 'Sonnenblumen und Äpfel', von: '09-01', bis: '09-30' },
];

// Ostersonntag (gregorianisch, anonymer Algorithmus nach Meeus/Jones/Butcher).
export function ostersonntag(jahr) {
  const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const monat = Math.floor((hh + l - 7 * m + 114) / 31), tag = ((hh + l - 7 * m + 114) % 31) + 1;
  return new Date(jahr, monat - 1, tag);
}

const plus = (datum, n) => new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + n);
const ersterAdvent = (j) => { const h = new Date(j, 11, 24); return new Date(j, 11, 24 - h.getDay() - 21); };
export const mmtt = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Automatischer Zeitraum eines beweglichen Fests als [von, bis] (Datum), passend zum Tag. */
export function autoFenster(id, tag) {
  const j = tag.getFullYear();
  if (id === 'weihnachten') {
    // Im Januar gilt noch die Weihnachtszeit des Vorjahres.
    return tag.getMonth() === 0 ? [ersterAdvent(j - 1), new Date(j, 0, 6)] : [ersterAdvent(j), new Date(j + 1, 0, 6)];
  }
  const o = ostersonntag(j);
  if (id === 'ostern') return [plus(o, -7), plus(o, 1)];
  if (id === 'fasching') return [plus(o, -52), plus(o, -46)]; // Weiberfastnacht bis Aschermittwoch
  return null;
}

/** Die Animationen in Jahresreihenfolge (nach ihrem Standard-Beginn), für die Liste in den Einstellungen. */
export function imJahreslauf(jahr = new Date().getFullYear()) {
  const beginn = (z) => (z.auto ? mmtt(autoFenster(z.id, new Date(jahr, 6, 1))[0]) : z.von);
  return [...ZEITEN].sort((a, b) => beginn(a).localeCompare(beginn(b)));
}

/** Zeitraum als 'MM-TT'-Paar: eigener Zeitraum aus den Einstellungen, sonst der feste Standard. */
export function festerZeitraum(z, eigen) {
  const e = eigen?.[z.id];
  if (e?.von && e?.bis) return [e.von, e.bis];
  return z.auto ? null : [z.von, z.bis];
}

function liegtIn(z, tag, eigen) {
  if (eigen?.[z.id]?.aus) return false;
  const fest = festerZeitraum(z, eigen);
  if (fest) {
    const [von, bis] = fest, t = mmtt(tag);
    return von <= bis ? t >= von && t <= bis : t >= von || t <= bis; // über den Jahreswechsel
  }
  const [von, bis] = autoFenster(z.id, tag);
  return tag >= von && tag <= bis;
}

/** Welche Animation gilt an diesem Tag? null = keine. */
export function saison(jetzt = new Date(), eigen = {}) {
  const tag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  return ZEITEN.find((z) => liegtIn(z, tag, eigen))?.id ?? null;
}
