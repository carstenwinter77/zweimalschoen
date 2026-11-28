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

const FUND_PREMIUM = [
  ['Schöner Fund!', 'Das Teil hat Klasse. Jemand wird sich sehr darüber freuen.'],
  ['Na, sieh mal an!', '{marke} im Spendensack, das ist ein kleiner Glücksmoment.'],
  ['Gutes Auge!', 'So ein Teil verdient einen Ehrenplatz auf der Stange.'],
  ['Qualität erkannt!', 'Gut gemacht. Davon profitieren am Ende alle.'],
  ['Da strahlt der Laden.', '{marke} bekommt jetzt ein zweites, schönes Leben.'],
  ['Volltreffer!', 'Solche Funde machen Second Hand so besonders.'],
  ['Hübsch, hübsch!', 'Das wird nicht lange hängen bleiben.'],
  ['Zweimal schön, mindestens!', 'Erst für die Spenderin oder den Spender, jetzt für jemand Neues.'],
  ['Ein echtes Lieblingsstück.', 'Danke, dass du so genau hinschaust.'],
  ['Feine Ware!', 'Mit {marke} hilft der Erlös gleich doppelt.'],
];

const FUND_LUXUS = [
  ['Wow, ein Schatz!', '{marke} findet man nicht alle Tage. Bitte kurz die Echtheit prüfen.'],
  ['Großer Moment!', 'Das ist ein Fund für die Vitrine. Echtheit prüfen nicht vergessen.'],
  ['Da glänzt etwas.', '{marke}! Am besten kurz der Filialleitung zeigen.'],
  ['Sternstunde!', 'So ein Teil bringt richtig etwas für die gute Sache.'],
  ['Hut ab!', 'Luxus im Spendensack. Erst Etikett und Nähte genau ansehen.'],
  ['Juwel entdeckt!', '{marke} macht heute jemanden sehr glücklich.'],
];

const GRUSS = {
  morgen: [
    ['Guten Morgen!', 'Schön, dass du da bist. Auf einen guten Tag im Laden.'],
    ['Moin!', 'Kaffee in der Hand? Dann kann es losgehen.'],
    ['Guten Morgen, schön dich zu sehen!', 'Mal schauen, welche Schätze heute auf dich warten.'],
  ],
  mittag: [
    ['Hallo!', 'Schön, dass du da bist. Danke für deine Zeit.'],
    ['Mahlzeit!', 'Frisch gestärkt geht das Auszeichnen gleich doppelt so gut.'],
  ],
  nachmittag: [
    ['Hallo, schön dass du da bist!', 'Jedes Teil, das du auszeichnest, hilft weiter.'],
    ['Schönen Nachmittag!', 'Auf viele gute Funde heute.'],
  ],
  abend: [
    ['Guten Abend!', 'Schön, dass du dir noch Zeit nimmst. Danke dir!'],
    ['Hallo zum Feierabend-Endspurt!', 'Noch ein paar Teile, dann ist geschafft.'],
  ],
  immer: [
    ['Hallo, schön dass du da bist!', 'Ohne dich gäbe es hier keine zweite Chance für schöne Kleidung.'],
    ['Willkommen zurück!', 'Die Preisliste ist bereit, die Schätze auch.'],
    ['Schön, dich zu sehen!', 'Auf einen Tag voller guter Funde.'],
  ],
  // Getrennt nach Wochentag, 0 = Sonntag.
  tag: {
    1: [['Guten Start in die Woche!', 'Schön, dass du da bist.']],
    5: [['Hallo, es ist Freitag!', 'Schön, dass du da bist. Das Wochenende ist schon in Sicht.']],
    6: [['Hallo am Samstag!', 'Samstags kommen oft die schönsten Spenden. Viel Freude!']],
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
  const [titel, text] = waehle(luxus ? FUND_LUXUS : FUND_PREMIUM, luxus ? 'luxus' : 'premium');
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
