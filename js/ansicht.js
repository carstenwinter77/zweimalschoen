// Einstellungen in Bereichen: Darstellung, Kleidungsstücke, Vorlesen/Haptik/Animation, Als App installieren, Hilfe.
// Die Einstellungen gelten pro Gerät und werden lokal gespeichert.
import { h, leere } from './dom.js';
import { zeigeEinfuehrung } from './einfuehrung.js';
import { alsApp, anleitungInhalt } from './installieren.js';
import { ZEITEN, autoFenster, imJahreslauf, festerZeitraum, mmtt, saison } from './saison.js';

const SCHLUESSEL = 'zms:ansicht';
const STANDARD = { modus: 'auto', schrift: 'normal', kontrast: 'normal', vorlesen: false, ruhig: false, haptik: true, freude: true, oberkategorien: true, haeufig: false, saison: {} };

const MODUS = [['auto', 'Automatisch (wie Gerät)'], ['hell', 'Hell'], ['dunkel', 'Dunkel']];
const SCHRIFT = [['normal', 'Normal'], ['gross', 'Groß'], ['sehr-gross', 'Sehr groß']];
const KONTRAST = [['normal', 'Normal'], ['hell', 'Hoher Kontrast hell'], ['dunkel', 'Hoher Kontrast dunkel']];

let einstellungen = lade();

function lade() {
  try { return { ...STANDARD, ...JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') }; } catch { return { ...STANDARD }; }
}
function speichere() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(einstellungen)); } catch { /* egal */ }
}

function anwenden() {
  const root = document.documentElement;
  root.dataset.modus = einstellungen.modus;
  root.dataset.schrift = einstellungen.schrift;
  root.dataset.kontrast = einstellungen.kontrast;
  root.classList.toggle('ruhig', einstellungen.ruhig);
  // Statusleisten-Farbe an den tatsächlich sichtbaren Hintergrund anpassen.
  const farbe = getComputedStyle(root).getPropertyValue('--flaeche').trim() || '#ffffff'; // wie der Kopf (Carsten 30.11.2026)
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.setAttribute('content', farbe); m.removeAttribute('media'); });
}

let sprichtGerade = false;
/** Liest einen Text vor, wenn "Vorlesen" eingeschaltet ist. */
export function sprich(text, erzwingen = false) {
  if ((!einstellungen.vorlesen && !erzwingen) || !text || !('speechSynthesis' in window)) return;
  try {
    const sy = window.speechSynthesis;
    // Mehrere Ansagen aus demselben Tippen (z. B. „Jacke“ und dann „Welche Marke?“) nacheinander sprechen.
    // Sonst Altes abbrechen, aber nur, wenn wirklich etwas läuft: Safari auf dem iPhone verschluckt
    // eine Ansage, die direkt nach cancel() kommt.
    if (!sprichtGerade && (sy.speaking || sy.pending)) sy.cancel();
    sprichtGerade = true;
    queueMicrotask(() => { sprichtGerade = false; });
    sy.resume?.();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.rate = 0.95;
    const stimme = window.speechSynthesis.getVoices().find((v) => v.lang?.startsWith('de'));
    if (stimme) u.voice = stimme;
    sy.speak(u);
  } catch { /* Vorlesen nicht verfügbar */ }
}

/** Begrüßung und Nachrichten bei schönen Funden. */
export const freudeAn = () => einstellungen.freude;
/** Eigene Einstellungen der Saison-Animationen: { id: { aus, von: 'MM-TT', bis: 'MM-TT' } }. */
export const saisonEigen = () => einstellungen.saison ?? {};
export const vorlesenAn = () => !!einstellungen.vorlesen;
export const oberkategorienAn = () => einstellungen.oberkategorien !== false;
// Carsten 29.11.2026: „Häufig bei dir“ nur auf Wunsch, Standard aus.
export const haeufigAn = () => einstellungen.haeufig === true;

// ---------- Haptik ----------
// Android: Vibrations-Schnittstelle des Browsers.
// iPhone/iPad: Safari kennt keine Vibration. Ab iOS 18 gibt aber das Umlegen eines Schalters
// (<input type="checkbox" switch>) ein leichtes Klick-Gefühl, das nutzen wir unsichtbar.
const istIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kannVibrieren = typeof navigator.vibrate === 'function';
export const haptikVerfuegbar = kannVibrieren || istIOS;
let iosSchalter = null;

function iosTick() {
  if (!iosSchalter) {
    iosSchalter = document.createElement('label');
    iosSchalter.setAttribute('aria-hidden', 'true');
    iosSchalter.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    iosSchalter.append(input);
    document.body.append(iosSchalter);
  }
  iosSchalter.click();
}

/** Kurzes, sanftes Feedback. art: 'tipp' beim Antippen, 'ergebnis' wenn der Preis erscheint. */
export function haptik(art = 'tipp') {
  if (!einstellungen.haptik) return;
  try {
    if (kannVibrieren) navigator.vibrate(art === 'ergebnis' ? [12, 70, 18] : 8);
    else if (istIOS) iosTick();
  } catch { /* nicht verfügbar */ }
}

function haptikBeimTippen(e) {
  if (iosSchalter?.contains(e.target)) return;
  const ziel = e.target.closest?.('button, a.knopf, .segment, .schalter, summary');
  if (ziel && !ziel.disabled) haptik();
}

function auswahlGruppe(titel, name, optionen, wert, onchange) {
  return h('fieldset', { class: 'ansicht-gruppe' },
    h('legend', {}, titel),
    h('div', { class: 'segmente' }, optionen.map(([id, label]) => h('label', { class: 'segment' },
      h('input', { type: 'radio', name, value: id, checked: wert === id, onchange: () => onchange(id) }),
      h('span', {}, label)))));
}

function schalter(titel, beschreibung, wert, onchange) {
  return h('label', { class: 'schalter' },
    h('span', { class: 'schalter-text' }, h('span', { class: 'schalter-titel' }, titel), beschreibung && h('span', { class: 'schalter-unter' }, beschreibung)),
    h('input', { type: 'checkbox', role: 'switch', checked: wert, onchange: (e) => onchange(e.target.checked) }));
}

export function initAnsicht(knopf, { geaendert } = {}) {
  anwenden();
  document.addEventListener('click', haptikBeimTippen, true);
  // Wechselt das Gerät zwischen hell und dunkel, die Statusleiste mitziehen.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', anwenden);
  const dialog = h('dialog', { class: 'ansicht-dialog', 'aria-labelledby': 'ansicht-titel' });
  document.body.append(dialog);

  // Carsten 29.11.2026: übersichtlich in Bereichen zum Hineintippen, ohne Speichern-Knopf.
  // Jede Änderung gilt sofort und bleibt auf diesem Gerät gemerkt.
  const setze = (k, v) => { einstellungen[k] = v; speichere(); anwenden(); };
  const name = (liste, id) => liste.find(([w]) => w === id)?.[1] ?? '';
  const anAus = (v) => (v ? 'an' : 'aus');

  const BEREICHE = [
    { id: 'darstellung', symbol: '🎨', titel: 'Darstellung', unter: () => `${name(SCHRIFT, einstellungen.schrift)}e Schrift, ${einstellungen.kontrast === 'normal' ? `Farben ${name(MODUS, einstellungen.modus).replace(' (wie Gerät)', '').toLowerCase()}` : 'hoher Kontrast'}`,
      inhalt: () => [
        auswahlGruppe('Schriftgröße', 'schrift', SCHRIFT, einstellungen.schrift, (v) => setze('schrift', v)),
        auswahlGruppe('Farbschema', 'modus', MODUS, einstellungen.modus, (v) => setze('modus', v)),
        auswahlGruppe('Kontrast', 'kontrast', KONTRAST, einstellungen.kontrast, (v) => setze('kontrast', v)),
        h('p', { class: 'erklaerung ansicht-notiz' }, 'Hoher Kontrast hat Vorrang vor dem Farbschema.'),
      ] },
    { id: 'liste', symbol: '👕', titel: 'Kleidungsstücke', unter: () => `Oberkategorien ${anAus(oberkategorienAn())}, Häufige ${anAus(haeufigAn())}`,
      inhalt: () => [
        schalter('Oberkategorien', 'An: erst die Warengruppe wählen (z. B. Jacken & Mäntel), dann das Kleidungsstück. Aus: alle Kleidungsstücke in einer langen Liste A–Z, Vintage und Textil & Handtücher am Ende.', oberkategorienAn(), (v) => { setze('oberkategorien', v); geaendert?.(); }),
        schalter('Häufige Kleidungsstücke anzeigen', 'Zeigt oben die Kleidungsstücke und Marken, die auf diesem Gerät am häufigsten gewählt wurden.', haeufigAn(), (v) => { setze('haeufig', v); geaendert?.(); }),
      ] },
    { id: 'gefuehl', symbol: '✨', titel: 'Vorlesen, Haptik und Animation', unter: () => `Vorlesen ${anAus(einstellungen.vorlesen)}, Haptik ${anAus(einstellungen.haptik)}`,
      inhalt: () => [
        schalter('Vorlesen', 'Liest jede Frage und den Preis laut vor.', einstellungen.vorlesen, (v) => { setze('vorlesen', v); if (v) sprich('Vorlesen ist eingeschaltet.'); }),
        schalter('Haptik', haptikVerfuegbar
          ? 'Sanftes Antippen-Gefühl bei jedem Knopf und wenn der Preis erscheint.'
          : 'Auf diesem Gerät nicht verfügbar (nur Handy und Tablet).', einstellungen.haptik, (v) => setze('haptik', v)),
        schalter('Begrüßung und schöne Funde', 'Ein kurzes Hallo beim ersten Start am Tag und eine Nachricht mit Konfetti, wenn der Preis 100 € oder mehr beträgt.', einstellungen.freude, (v) => setze('freude', v)),
        schalter('Weniger Bewegung', 'Schaltet Animationen ab, auch das Konfetti.', einstellungen.ruhig, (v) => setze('ruhig', v)),
      ] },
    { id: 'animationen', symbol: '🎉', titel: 'Animationen',
      unter: () => { const an = ZEITEN.filter((z) => !saisonEigen()[z.id]?.aus).length; const heute = ZEITEN.find((z) => z.id === saison(new Date(), saisonEigen()));
        return `${an} von ${ZEITEN.length} an${heute ? `, heute: ${heute.name}` : ''}`; },
      inhalt: () => saisonInhalt() },
    { id: 'app', symbol: '📲', titel: 'Als App installieren', unter: () => (alsApp() ? 'Schon installiert' : 'So kommt der Preisfinder auf den Home-Bildschirm'),
      inhalt: () => [anleitungInhalt(() => zeichne('app'))] },
    { id: 'hilfe', symbol: '❓', titel: 'Hilfe', unter: () => 'So funktioniert der Preisfinder',
      inhalt: () => [
        h('ol', { class: 'hilfe-liste' },
          h('li', {}, 'Kleidungsstück wählen: über die Oberkategorie, die Liste A–Z oder die Suche.'),
          h('li', {}, 'Marke suchen oder über die Buchstaben A bis Z finden. Unbekannte Marken über „Ohne Marke“.'),
          h('li', {}, 'Edles Material vom Etikett mit Anteil eintragen, sonst „Kein besonderes Material“.'),
          h('li', {}, 'Der Preis erscheint groß mit Rechenweg.'),
          h('li', {}, 'Jeder gewählte Schritt oben oder links lässt sich antippen und ändern.'),
          h('li', {}, 'Eine Seite zurück: vom linken Rand nach rechts wischen.'),
          h('li', {}, 'Suchen: unten ins Suchfeld tippen und z. B. „Bluse Zara“ schreiben. Tippfehler und ungefähre Namen findet die Suche auch.')),
        h('div', { class: 'ansicht-knoepfe' },
          h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => { dialog.close(); zeigeEinfuehrung(true); } }, 'Einführung noch einmal ansehen'),
          h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => zeichne('app') }, 'Als App installieren: Anleitung')),
      ] },
  ];

  // Carsten 29.11.2026: eigener Bereich für die Animationen, jede mit Zeitfenster zum Anpassen.
  const MONATE = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  const datumText = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  const mmttText = (w) => `${Number(w.slice(3))}. ${MONATE[Number(w.slice(0, 2)) - 1]}`;
  const setzeSaison = (id, wert) => {
    const alle = { ...saisonEigen() };
    if (wert && Object.keys(wert).length) alle[id] = wert; else delete alle[id];
    setze('saison', alle);
  };
  const datumWahl = (label, wert, onchange) => {
    const [mm, tt] = wert.split('-').map(Number);
    const tag = h('select', { 'aria-label': `${label} Tag`, onchange: () => onchange(`${String(monat.value).padStart(2, '0')}-${String(tag.value).padStart(2, '0')}`) },
      Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1, selected: i + 1 === tt }, `${i + 1}.`)));
    const monat = h('select', { 'aria-label': `${label} Monat`, onchange: () => onchange(`${String(monat.value).padStart(2, '0')}-${String(tag.value).padStart(2, '0')}`) },
      MONATE.map((m, i) => h('option', { value: i + 1, selected: i + 1 === mm }, m)));
    return h('span', { class: 'saison-datum' }, h('span', { class: 'saison-datum-label' }, label), tag, monat);
  };
  const saisonInhalt = () => {
    const eigen = saisonEigen();
    const heute = new Date();
    return [
      h('p', { class: 'erklaerung ansicht-notiz' }, 'Jede Animation erscheint nur beim ersten Öffnen des Tages und nur in ihrem Zeitraum. Überschneiden sich Zeiträume, gilt der obere Eintrag. „Weniger Bewegung“ und „Begrüßung“ (unter „Vorlesen, Haptik und Animation“) schalten alle ab.'),
      h('ul', { class: 'saison-liste' }, imJahreslauf().map((z) => {
        const e = eigen[z.id] ?? {};
        const fest = festerZeitraum(z, eigen);
        const auto = !fest;
        const geaendert = Boolean(e.von);
        const neu = () => zeichne('animationen');
        let zeitraum;
        if (auto) {
          const [von, bis] = autoFenster(z.id, heute);
          zeitraum = [
            h('span', { class: 'saison-auto' }, `Automatisch: ${z.auto}`, h('br'), `(${datumText(von)} bis ${datumText(bis)})`),
            h('button', { type: 'button', class: 'knopf knopf-leise knopf-klein', onclick: () => { setzeSaison(z.id, { ...e, von: mmtt(von), bis: mmtt(bis) }); neu(); } }, 'Eigenen Zeitraum festlegen'),
          ];
        } else {
          zeitraum = [
            h('span', { class: 'saison-von-bis' },
              datumWahl('von', fest[0], (w) => { setzeSaison(z.id, { ...saisonEigen()[z.id], von: w, bis: festerZeitraum(z, saisonEigen())[1] }); }),
              datumWahl('bis', fest[1], (w) => { setzeSaison(z.id, { ...saisonEigen()[z.id], von: festerZeitraum(z, saisonEigen())[0], bis: w }); })),
            geaendert && h('button', { type: 'button', class: 'knopf knopf-leise knopf-klein', onclick: () => { const { aus } = e; setzeSaison(z.id, aus ? { aus } : null); neu(); } },
              z.auto ? 'Wieder automatisch' : `Standard (${mmttText(z.von)} bis ${mmttText(z.bis)})`),
          ];
        }
        return h('li', { class: `saison-zeile${e.aus ? ' saison-aus' : ''}` },
          schalter(`${z.symbol} ${z.name}`, z.bild, !e.aus, (v) => { const rest = { ...saisonEigen()[z.id] }; if (v) delete rest.aus; else rest.aus = true; setzeSaison(z.id, rest); neu(); }),
          h('div', { class: 'saison-zeitraum' }, zeitraum,
            h('button', { type: 'button', class: 'knopf knopf-leise knopf-klein', onclick: () => { import('./freude.js').then((m) => m.zeigeSaison(z.id)); } }, 'Ansehen')));
      })),
    ];
  };

  const zeichne = (seite = null) => {
    const b = BEREICHE.find((x) => x.id === seite);
    leere(dialog,
      h('form', { method: 'dialog', class: 'ansicht-inhalt' },
        h('div', { class: 'ansicht-kopf' },
          b && h('button', { type: 'button', class: 'ansicht-zurueck', 'aria-label': 'Zurück zu allen Einstellungen', onclick: () => zeichne() }, '‹'),
          h('h2', { id: 'ansicht-titel' }, b ? b.titel : 'Einstellungen'),
          h('button', { type: 'submit', class: 'loeschen', 'aria-label': 'Schließen' }, '✕')),
        b ? b.inhalt() : [
          h('ul', { class: 'ansicht-bereiche' }, BEREICHE.map((x) => h('li', {},
            h('button', { type: 'button', class: 'ansicht-bereich', onclick: () => zeichne(x.id) },
              h('span', { class: 'ansicht-bereich-symbol', 'aria-hidden': 'true' }, x.symbol),
              h('span', { class: 'ansicht-bereich-text' }, h('span', { class: 'ansicht-bereich-titel' }, x.titel), h('span', { class: 'ansicht-bereich-unter' }, x.unter())),
              h('span', { class: 'ansicht-bereich-pfeil', 'aria-hidden': 'true' }, '›'))))),
          zuruecksetzen(),
          // Carsten 30.11.2026: „Preisliste“ (Bearbeitungsbereich) aus dem Kopf hierher, ganz nach unten.
          h('button', { type: 'button', class: 'ansicht-bereich ansicht-preisliste', onclick: () => { dialog.close(); location.hash = '#admin'; } },
            h('span', { class: 'ansicht-bereich-symbol', 'aria-hidden': 'true' }, '📋'),
            h('span', { class: 'ansicht-bereich-text' }, h('span', { class: 'ansicht-bereich-titel' }, 'Preisliste'),
              h('span', { class: 'ansicht-bereich-unter' }, 'Preise, Marken und Materialien bearbeiten (später mit Passwort)')),
            h('span', { class: 'ansicht-bereich-pfeil', 'aria-hidden': 'true' }, '›')),
        ],
        h('p', { class: 'erklaerung ansicht-sofort' }, 'Änderungen gelten sofort und bleiben auf diesem Gerät gemerkt.')));
    dialog.scrollTop = 0;
    dialog.querySelector('.ansicht-inhalt')?.scrollTo?.(0, 0);
    (dialog.querySelector('.ansicht-zurueck') ?? dialog.querySelector('.ansicht-bereich'))?.focus();
  };

  // Zurücksetzen erst nach Rückfrage, direkt im Dialog (confirm() wird nicht überall angezeigt).
  const zuruecksetzen = () => {
    const zeile = h('div', { class: 'aktionen ansicht-reset' });
    const normal = () => leere(zeile,
      h('button', { type: 'button', class: 'knopf knopf-leise', onclick: frage }, 'Alles zurücksetzen'));
    const frage = () => {
      leere(zeile,
        h('p', { class: 'rueckfrage', role: 'alert' }, 'Wirklich alle Einstellungen auf Standard zurücksetzen?'),
        h('button', { type: 'button', class: 'knopf knopf-leise', onclick: normal }, 'Abbrechen'),
        h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => {
          einstellungen = { ...STANDARD }; speichere(); anwenden(); geaendert?.(); zeichne();
        } }, 'Ja, zurücksetzen'));
      zeile.querySelector('button')?.focus();
    };
    normal();
    return zeile;
  };

  knopf.addEventListener('click', () => {
    zeichne();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
}
