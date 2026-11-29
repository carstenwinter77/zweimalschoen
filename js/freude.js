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
function zeige(titel, text, art, dauer = 4200) {
  aktiv?.remove();
  const konfetti = h('div', { class: 'freude-konfetti', 'aria-hidden': 'true' },
    Array.from({ length: art === 'gruss' ? 10 : 18 }, (_, i) => h('i', {
      style: `--x:${Math.round((Math.random() * 2 - 1) * 160)}px;--y:${Math.round(40 + Math.random() * 110)}px;`
        + `--r:${Math.round(Math.random() * 540 - 270)}deg;--d:${(i % 6) * 40}ms;--f:${i % 3}`,
    })));
  const karte = h('div', { class: `freude freude-${art}`, role: 'status', 'aria-live': 'polite', onclick: () => schliesse() },
    konfetti,
    h('span', { class: 'freude-symbol', 'aria-hidden': 'true' }, art === 'luxus' ? '💎' : art === 'gruss' ? '👋' : '✨'),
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

/** Beim ersten Start des Tages. */
export function begruesse(jetzt = new Date()) {
  if (!freudeAn()) return;
  const heute = jetzt.toLocaleDateString('sv-SE'); // JJJJ-MM-TT in Ortszeit
  try {
    if (localStorage.getItem(GRUSS_KEY) === heute) return;
    localStorage.setItem(GRUSS_KEY, heute);
  } catch { return; } // ohne Speicher lieber gar nicht, sonst kommt der Gruß bei jedem Start
  const auswahl = [...GRUSS[tageszeit(jetzt.getHours())], ...GRUSS.immer, ...(GRUSS.tag[jetzt.getDay()] ?? [])];
  const [titel, text] = waehle(auswahl, 'gruss');
  setTimeout(() => zeige(titel, text, 'gruss', 3600), 400);
}

export const _texte = { FUND_PREMIUM, FUND_LUXUS, GRUSS };
