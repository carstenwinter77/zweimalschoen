// Einstellungen: Oberkategorien, größere Schrift, mehr Kontrast, Vorlesen, weniger Bewegung, Haptik.
// Die Einstellungen gelten pro Gerät und werden lokal gespeichert.
import { h, leere } from './dom.js';
import { zeigeEinfuehrung } from './einfuehrung.js';

const SCHLUESSEL = 'zms:ansicht';
const STANDARD = { modus: 'auto', schrift: 'normal', kontrast: 'normal', vorlesen: false, ruhig: false, haptik: true, freude: true, oberkategorien: true, haeufig: false };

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
  const farbe = getComputedStyle(root).getPropertyValue('--hintergrund').trim() || '#faf6f8';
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

  const zeichne = () => {
    const setze = (k, v) => { einstellungen[k] = v; speichere(); anwenden(); };
    leere(dialog,
      h('form', { method: 'dialog', class: 'ansicht-inhalt' },
        h('div', { class: 'ansicht-kopf' },
          h('h2', { id: 'ansicht-titel' }, 'Einstellungen'),
          h('button', { type: 'submit', class: 'loeschen', 'aria-label': 'Schließen' }, '✕')),
        schalter('Oberkategorien', 'An: erst die Warengruppe wählen (z. B. Jacken & Mäntel), dann das Kleidungsstück. Aus: alle Kleidungsstücke in einer langen Liste A–Z.', oberkategorienAn(), (v) => {
          setze('oberkategorien', v);
          geaendert?.();
        }),
        schalter('Häufige Kleidungsstücke anzeigen', 'Zeigt oben die Kleidungsstücke und Marken, die auf diesem Gerät am häufigsten gewählt wurden.', haeufigAn(), (v) => {
          setze('haeufig', v);
          geaendert?.();
        }),
        h('h3', { class: 'ansicht-zwischentitel' }, 'Ansicht und Hilfe'),
        auswahlGruppe('Farbschema', 'modus', MODUS, einstellungen.modus, (v) => setze('modus', v)),
        auswahlGruppe('Schriftgröße', 'schrift', SCHRIFT, einstellungen.schrift, (v) => setze('schrift', v)),
        auswahlGruppe('Kontrast', 'kontrast', KONTRAST, einstellungen.kontrast, (v) => setze('kontrast', v)),
        h('p', { class: 'erklaerung ansicht-notiz' }, 'Hoher Kontrast hat Vorrang vor dem Farbschema.'),
        schalter('Vorlesen', 'Liest jede Frage und den Preis laut vor.', einstellungen.vorlesen, (v) => {
          setze('vorlesen', v);
          if (v) sprich('Vorlesen ist eingeschaltet.');
        }),
        schalter('Begrüßung und schöne Funde', 'Ein kurzes Hallo beim ersten Start am Tag und eine Nachricht bei Premium- und Luxusmarken.', einstellungen.freude, (v) => setze('freude', v)),
        schalter('Weniger Bewegung', 'Schaltet Animationen ab, auch das Konfetti.', einstellungen.ruhig, (v) => setze('ruhig', v)),
        schalter('Haptik', haptikVerfuegbar
          ? 'Sanftes Antippen-Gefühl bei jedem Knopf und wenn der Preis erscheint.'
          : 'Auf diesem Gerät nicht verfügbar (nur Handy und Tablet).', einstellungen.haptik, (v) => setze('haptik', v)),
        h('details', { class: 'hilfe' },
          h('summary', {}, 'So funktioniert der Preisfinder'),
          h('ol', {},
            h('li', {}, 'Kleidungsstück wählen: über die Oberkategorie, die Liste A–Z oder die Suche.'),
            h('li', {}, 'Marke suchen oder über die Buchstaben A bis Z finden. Unbekannte Marken über „Ohne Marke / unbekannt“.'),
            h('li', {}, 'Edles Material vom Etikett mit Anteil eintragen, sonst „Kein besonderes Material“.'),
            h('li', {}, 'Der Preis erscheint groß mit Rechenweg.'),
            h('li', {}, 'Jeder gewählte Schritt oben oder links lässt sich antippen und ändern.'),
            h('li', {}, 'Eine Seite zurück: vom linken Rand nach rechts wischen.'),
            h('li', {}, 'Sprechen: unten auf „Sprechen“ tippen, z. B. „Esprit Bluse“. Auf dem iPhone nur in Safari und nur, wenn Siri an ist (Einstellungen › Siri) und die Diktierfunktion an ist (Einstellungen › Allgemein › Tastatur). Sonst das Mikrofon der Tastatur nutzen.')),
          h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => { dialog.close(); zeigeEinfuehrung(true); } }, 'Einführung noch einmal ansehen')),
        aktionen()));
  };

  // Zurücksetzen erst nach Rückfrage, direkt im Dialog (confirm() wird nicht überall angezeigt).
  const aktionen = () => {
    const zeile = h('div', { class: 'aktionen' });
    const normal = () => leere(zeile,
      h('button', { type: 'button', class: 'knopf knopf-leise', onclick: frage }, 'Zurücksetzen'),
      h('button', { type: 'submit', class: 'knopf knopf-haupt' }, 'Fertig'));
    const frage = () => {
      leere(zeile,
        h('p', { class: 'rueckfrage', role: 'alert' }, 'Wirklich alle Einstellungen auf Standard zurücksetzen?'),
        h('button', { type: 'button', class: 'knopf knopf-leise', onclick: normal }, 'Abbrechen'),
        h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => {
          einstellungen = { ...STANDARD }; speichere(); anwenden(); zeichne();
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
