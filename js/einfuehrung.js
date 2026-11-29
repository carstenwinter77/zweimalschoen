// Kurze Einführung beim ersten Start: wenige Karten, jederzeit überspringbar.
// Wie man den Preisfinder als App installiert, steht im Hinweis oben (installieren.js).
import { h, leere } from './dom.js';
import { alsApp } from './installieren.js';

const SCHLUESSEL = 'zms:einfuehrung';
function karten() {
  const liste = [
    { symbol: '👋', titel: 'Willkommen beim Preisfinder', text: 'Mit wenigen Klicks zum richtigen Preis.' },
    { symbol: '👕', titel: '1. Kleidungsstück auswählen', text: 'Über die Oberkategorie oder die alphabetische Liste den Grundpreis ermitteln.' },
    { symbol: '🏷️', titel: '2. Marke und Material', text: 'Marken und edle Stoffe geben einen Aufschlag.' },
    { symbol: '💶', titel: 'Der Preis steht immer unten', text: 'Er rechnet bei jedem Schritt mit. Antippen zeigt, wie der Preis zustande kommt.' },
    { symbol: '🔍', titel: 'Suchen', text: 'Unten auf „Suchen“ tippen und zum Beispiel „Esprit Bluse“ schreiben. Ungefähre Namen und Tippfehler versteht die Suche auch.' },
    { symbol: '👈', titel: 'Zurück mit einem Wisch', text: 'Vom linken Rand nach rechts wischen, und du bist eine Seite zurück. Oder unten auf „Zurück“.' },
  ];
  return liste;
}

/** Zeigt die Einführung. erzwingen: auch wenn sie schon gesehen wurde (aus den Einstellungen). */
// Doppelt merken (localStorage und Cookie), falls ein Speicher vom Gerät geleert wird.
function gesehen() {
  try { if (localStorage.getItem(SCHLUESSEL)) return true; } catch { /* weiter */ }
  return document.cookie.split('; ').some((c) => c.startsWith('zms_einfuehrung='));
}
function merke() {
  const tag = new Date().toISOString().slice(0, 10);
  try { localStorage.setItem(SCHLUESSEL, tag); } catch { /* egal */ }
  try { document.cookie = `zms_einfuehrung=${tag}; max-age=${60 * 60 * 24 * 3650}; path=/; SameSite=Lax`; } catch { /* egal */ }
}

export function zeigeEinfuehrung(erzwingen = false) {
  if (!erzwingen) {
    if (gesehen()) return false;
    // Als Home-Bildschirm-App hat das iPhone einen eigenen Speicher. Wer die App installiert hat,
    // kennt die Einführung schon aus Safari: dann nicht noch einmal zeigen.
    if (alsApp()) { merke(); return false; }
  }
  const liste = karten();
  let i = 0;
  const d = h('dialog', { class: 'einfuehrung', 'aria-labelledby': 'einf-titel' });
  const fertig = () => { merke(); d.close(); };
  d.addEventListener('close', () => { fertig(); d.remove(); }, { once: true });
  const zeichne = () => {
    const k = liste[i];
    const letzte = i === liste.length - 1;
    leere(d, h('div', { class: 'einf-inhalt' },
      h('div', { class: 'einf-symbol', 'aria-hidden': 'true' }, k.symbol),
      h('h2', { id: 'einf-titel' }, k.titel),
      h('p', {}, k.text),
      h('div', { class: 'einf-punkte', 'aria-hidden': 'true' }, liste.map((_, n) => h('span', { class: n === i ? 'an' : '' }))),
      h('p', { class: 'einf-zaehler' }, `${i + 1} von ${liste.length}`),
      h('div', { class: 'einf-knoepfe' },
        !letzte && h('button', { type: 'button', class: 'knopf knopf-leise', onclick: fertig }, 'Überspringen'),
        i > 0 && h('button', { type: 'button', class: 'knopf knopf-leise', onclick: () => { i -= 1; zeichne(); } }, 'Zurück'),
        h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: () => { if (letzte) fertig(); else { i += 1; zeichne(); } } }, letzte ? 'Los geht’s' : 'Weiter'))));
    d.querySelector('.knopf-haupt')?.focus();
  };
  document.body.append(d);
  zeichne();
  d.showModal();
  return true;
}
