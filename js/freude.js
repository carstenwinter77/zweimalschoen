// Kleine Freuden: Begrüßung beim ersten Start des Tages und eine Nachricht bei einem schönen Fund
// (Marke der Stufe Premium oder Luxus). Abschaltbar unter „Aa“, Animationen folgen „Weniger Bewegung“.
import { h } from './dom.js';
import { freudeAn } from './ansicht.js';

const GRUSS_KEY = 'zms:gruss-tag';
const zuletzt = {};

// Zufällig, aber nie zweimal hintereinander derselbe Text.
function waehle(liste, gruppe) {
  let i = Math.floor(Math.random() * liste.length);
  if (liste.length > 1 && i === zuletzt[gruppe]) i = (i + 1) % liste.length;
  zuletzt[gruppe] = i;
  return liste[i];
}

// Nur Wertschätzung, keine Behauptungen über Spenden, Verkäufe oder den Alltag im Laden.
const FUND_PREMIUM = [
  ['Schöner Fund!', 'Das Teil hat Klasse. Gut, dass du es entdeckt hast.'],
  ['Na, sieh mal an!', '{marke}, da hast du ein gutes Auge bewiesen.'],
  ['Gutes Auge!', 'So ein Teil verdient einen schönen Platz.'],
  ['Qualität erkannt!', 'Gut gemacht, danke für deine Sorgfalt.'],
  ['Da strahlt der Laden.', '{marke} bekommt jetzt ein zweites, schönes Leben.'],
  ['Volltreffer!', 'Solche Funde machen Second Hand so besonders.'],
  ['Hübsch, hübsch!', 'Schön, dass du so genau hinschaust.'],
  ['Zweimal schön, mindestens!', 'Erst für die Person, die es gespendet hat, jetzt für jemand Neues.'],
  ['Ein echtes Lieblingsstück.', 'Danke, dass du so genau hinschaust.'],
  ['Feine Ware!', '{marke} in guten Händen. Danke dir!'],
];

const FUND_LUXUS = [
  ['Wow, ein Schatz!', '{marke} findet man nicht alle Tage. Bitte kurz die Echtheit prüfen.'],
  ['Großer Moment!', 'Ein Fund für die Vitrine. Echtheit prüfen nicht vergessen.'],
  ['Da glänzt etwas.', '{marke}! Am besten kurz der Filialleitung zeigen.'],
  ['Sternstunde!', 'Toll entdeckt. Danke für dein gutes Auge.'],
  ['Hut ab!', 'Ein besonderes Stück. Erst Etikett und Nähte genau ansehen.'],
  ['Juwel entdeckt!', '{marke}, schön, dass du es erkannt hast.'],
];

// Begrüßung: einfach Wertschätzung für die Kollegin oder den Kollegen.
const GRUSS = {
  morgen: [
    ['Guten Morgen!', 'Schön, dass du da bist.'],
    ['Moin!', 'Schön, dich zu sehen. Danke, dass du heute dabei bist.'],
    ['Guten Morgen, schön dich zu sehen!', 'Wir freuen uns, dass du da bist.'],
  ],
  mittag: [
    ['Hallo!', 'Schön, dass du da bist. Danke für deine Zeit.'],
    ['Hallo, schön dich zu sehen!', 'Danke, dass du mit anpackst.'],
  ],
  nachmittag: [
    ['Hallo, schön dass du da bist!', 'Danke für deinen Einsatz.'],
    ['Schönen Nachmittag!', 'Gut, dass du da bist.'],
  ],
  abend: [
    ['Guten Abend!', 'Schön, dass du da bist. Danke dir!'],
    ['Hallo!', 'Danke, dass du dir Zeit nimmst.'],
  ],
  immer: [
    ['Hallo, schön dass du da bist!', 'Deine Hilfe macht hier den Unterschied.'],
    ['Willkommen!', 'Schön, dass du heute dabei bist.'],
    ['Schön, dich zu sehen!', 'Danke für alles, was du hier tust.'],
    ['Hallo!', 'Wie gut, dass es dich gibt. Danke für deine Zeit.'],
  ],
  // Getrennt nach Wochentag, 0 = Sonntag.
  tag: {
    1: [['Guten Start in die Woche!', 'Schön, dass du da bist.']],
    5: [['Hallo!', 'Schön, dass du auch heute da bist. Danke dir!']],
    6: [['Hallo!', 'Schön, dass du dir am Samstag Zeit nimmst. Danke!']],
  },
};

function tageszeit(stunde) {
  if (stunde < 11) return 'morgen';
  if (stunde < 14) return 'mittag';
  if (stunde < 18) return 'nachmittag';
  return 'abend';
}

let aktiv = null;

/** Zeigt eine kurze Nachricht oben auf dem Bildschirm. Tippen schließt sie. */
function zeige(titel, text, art, dauer = 4200, symbol = null) {
  aktiv?.remove();
  const konfetti = h('div', { class: 'freude-konfetti', 'aria-hidden': 'true' },
    Array.from({ length: art === 'gruss' ? 10 : 18 }, (_, i) => h('i', {
      style: `--x:${Math.round((Math.random() * 2 - 1) * 160)}px;--y:${Math.round(40 + Math.random() * 110)}px;`
        + `--r:${Math.round(Math.random() * 540 - 270)}deg;--d:${(i % 6) * 40}ms;--f:${i % 3}`,
    })));
  const karte = h('div', { class: `freude freude-${art}`, role: 'status', 'aria-live': 'polite', onclick: () => schliesse() },
    konfetti,
    h('span', { class: 'freude-symbol', 'aria-hidden': 'true' }, symbol ?? (art === 'luxus' ? '💎' : art === 'gruss' ? '👋' : '✨')),
    h('span', { class: 'freude-text' }, h('strong', {}, titel), h('span', {}, text)));
  const schliesse = () => {
    if (!karte.isConnected) return;
    karte.classList.add('weg');
    setTimeout(() => karte.remove(), 300);
  };
  document.body.append(karte);
  aktiv = karte;
  setTimeout(schliesse, dauer);
}

/** Bei Marken der Stufe Premium oder Luxus. */
export function feiereFund(stufeId, marke) {
  if (!freudeAn() || !['premium', 'luxus'].includes(stufeId)) return;
  const luxus = stufeId === 'luxus';
  // Ohne Marke nur Texte, die keine Marke nennen.
  const liste = (luxus ? FUND_LUXUS : FUND_PREMIUM).filter(([, t]) => marke || !t.includes('{marke}'));
  const [titel, text] = waehle(liste, luxus ? 'luxus' : 'premium');
  zeige(titel, text.replace('{marke}', marke || 'Diese Marke'), luxus ? 'luxus' : 'premium');
}

// Ostersonntag (gregorianisch, anonymer Algorithmus nach Meeus/Jones/Butcher).
export function ostersonntag(jahr) {
  const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const monat = Math.floor((hh + l - 7 * m + 114) / 31), tag = ((hh + l - 7 * m + 114) % 31) + 1;
  return new Date(jahr, monat - 1, tag);
}

// Carsten 29.11.2026: Weihnachtszeit (1. Advent bis 6. Januar) mit Schneeflocken,
// Osterzeit (Palmsonntag bis Ostermontag) mit Ostereiern, dazu Herbst, Halloween und alle weiteren Zeiten des Jahres.
export function saison(jetzt = new Date()) {
  const tag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  const j = tag.getFullYear(), m = tag.getMonth(), d = tag.getDate();
  const plus = (datum, n) => new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + n);
  // Carsten 29.11.2026: das ganze Jahr über eine passende Animation, besondere Tage zuerst.
  if (m === 11 && d === 31) return 'silvester';
  if (m === 0 && d === 1) return 'neujahr';
  const heiligabend = new Date(j, 11, 24);
  const advent = new Date(j, 11, 24 - heiligabend.getDay() - 21); // 4. Sonntag vor dem 25.12.
  if (tag >= advent || (m === 0 && d <= 6)) return 'weihnachten';
  const ostern = ostersonntag(j);
  if (tag >= plus(ostern, -7) && tag <= plus(ostern, 1)) return 'ostern';
  if (tag >= plus(ostern, -52) && tag <= plus(ostern, -46)) return 'fasching'; // Weiberfastnacht bis Aschermittwoch
  if (m === 1 && d === 14) return 'valentin';
  if (m === 9 && d >= 24) return 'halloween';
  if (m === 9 || m === 10) return 'herbst';
  if (m <= 1) return 'winter';
  if (m <= 4) return 'fruehling';
  if (m <= 7) return 'sommer';
  return 'spaetsommer';
}

// Ohne eigene Grüße (gruss) kommen die üblichen Begrüßungen, nur mit dem Symbol der Jahreszeit.
// Bewegung je Zeichen: Standard fallen; flieg = quer fliegen, steig = aufsteigen, funkel = aufleuchten,
// o = Seifenblase, z = Tannenzweig, b = Weihnachtskugel in Zweimalschön-Lila (Carsten 29.11.), k = Feuerwerk (mit CSS gezeichnet, weil die Feuerwerk-Emojis eckige Bilder sind).
const SAISON = {
  silvester: { symbol: '🥂', zeichen: ['k', '✨', 'k', 'k', '✨'], anzahl: 16, gruss: [['Guten Rutsch!', 'Danke für deine Zeit und deine Hilfe in diesem Jahr.']] },
  neujahr: { symbol: '🍀', zeichen: ['k', '✨', 'k', 'k', '✨'], anzahl: 16, gruss: [['Frohes neues Jahr!', 'Schön, dass du heute da bist.']] },
  weihnachten: { symbol: '🎄', zeichen: ['z', 'b', 'z', 'b', 'z'], anzahl: 20, gruss: [['Schöne Adventszeit!', 'Danke, dass du in dieser Zeit für andere da bist.'], ['Frohe Weihnachtszeit!', 'Schön, dass du heute hier bist.']] },
  winter: { symbol: '⛄', zeichen: ['❄', '❅', '❆'], anzahl: 12 },
  fasching: { symbol: '🎭', zeichen: ['🎊', '🎉', '🎭', '🎊'], gruss: [['Helau und Alaaf!', 'Schön, dass du heute da bist.'], ['Bunte Grüße!', 'Danke für deine Zeit und deine Hilfe.']] },
  valentin: { symbol: '💕', zeichen: ['💕', '❤️', '💗', '❤️'], gruss: [['Alles Liebe!', 'Schön, dass du heute da bist.']] },
  fruehling: { symbol: '🌸', zeichen: ['🌸', '🦋', '🌸', '🌼'] },
  ostern: { symbol: '🐣', zeichen: ['🥚', '🐣', '🐰', '🌷'], gruss: [['Frohe Ostern!', 'Schön, dass du heute da bist.'], ['Schöne Osterzeit!', 'Danke für deine Zeit und deine Hilfe.']] },
  sommer: { symbol: '☀️', zeichen: ['o', 'o', '☀️', 'o', 'o'] },
  spaetsommer: { symbol: '🌻', zeichen: ['🌻', '🍎', '🌻', '🍏'] },
  herbst: { symbol: '🍂', zeichen: ['🍂', '🍁', '🍃', '🍁'], anzahl: 18, gruss: [['Schöner Herbsttag!', 'Schön, dass du heute da bist.'], ['Hallo im Herbst!', 'Danke für deine Zeit und deine Hilfe.']] },
  halloween: { symbol: '🎃', zeichen: ['🦇', '🎃', '🦇', '🎃', '🦇'], gruss: [['Happy Halloween!', 'Schaurig schön, dass du heute da bist.'], ['Buh!', 'Keine Angst, nur ein Dankeschön für deine Hilfe.']] },
};
const BEWEGUNG = { '🦇': 'flieg', '🦋': 'flieg', '💕': 'steig', '❤️': 'steig', '💗': 'steig', o: 'blase', k: 'knall', z: 'zweig', b: 'kugel', '✨': 'funkel', '☀️': 'funkel' };
const KLASSE = { silvester: 'feuerwerk', neujahr: 'feuerwerk', winter: 'weihnachten', fruehling: 'herbst', spaetsommer: 'herbst' };

/** Kurzer Regen aus Schneeflocken, Blättern, Herzen … nur zur Begrüßung. */
function saisonRegen(art) {
  const { zeichen, anzahl } = SAISON[art];
  const n = anzahl ?? (art === 'weihnachten' ? 26 : 14);
  const regen = h('div', { class: `saison-regen saison-${art} saison-${KLASSE[art] ?? art}`, 'aria-hidden': 'true' },
    Array.from({ length: n }, (_, i) => {
      const z = zeichen[i % zeichen.length];
      return h('span', {
        class: BEWEGUNG[z] ?? null,
        style: `left:${Math.round(Math.random() * 96)}%;--h:${Math.round(8 + Math.random() * 55)}%;--d:${(Math.random() * 1.6).toFixed(2)}s;--t:${(2.6 + Math.random() * 1.6).toFixed(2)}s;`
          + `--s:${(0.7 + Math.random() * 0.7).toFixed(2)};--x:${Math.round(Math.random() * 60 - 30)}px`,
      }, ['o', 'k', 'z', 'b'].includes(z) ? '' : z);
    }));
  document.body.append(regen);
  setTimeout(() => regen.remove(), 5200);
}

/** Beim ersten Start des Tages. */
export function begruesse(jetzt = new Date()) {
  if (!freudeAn()) return;
  const heute = jetzt.toLocaleDateString('sv-SE'); // JJJJ-MM-TT in Ortszeit
  try {
    if (localStorage.getItem(GRUSS_KEY) === heute) return;
    localStorage.setItem(GRUSS_KEY, heute);
  } catch { return; } // ohne Speicher lieber gar nicht, sonst kommt der Gruß bei jedem Start
  const zeit = saison(jetzt);
  const eigene = zeit && SAISON[zeit].gruss;
  const auswahl = eigene ? SAISON[zeit].gruss : [...GRUSS[tageszeit(jetzt.getHours())], ...GRUSS.immer, ...(GRUSS.tag[jetzt.getDay()] ?? [])];
  const [titel, text] = waehle(auswahl, eigene ? `gruss-${zeit}` : 'gruss');
  setTimeout(() => { zeige(titel, text, 'gruss', 3600, zeit && SAISON[zeit].symbol); if (zeit) saisonRegen(zeit); }, 400);
}

export const _texte = { FUND_PREMIUM, FUND_LUXUS, GRUSS };
