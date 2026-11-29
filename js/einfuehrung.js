// Kurze Einführung beim ersten Start: wenige Karten, jederzeit überspringbar.
// Danach der Hinweis, wie man den Preisfinder als App auf den Home-Bildschirm legt.
import { h, leere } from './dom.js';

const SCHLUESSEL = 'zms:einfuehrung';
let installieren = null; // Android/Chrome: eigenes Installieren-Fenster
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installieren = e; });

const istIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// Android: Chrome bietet meist einen eigenen Installieren-Knopf an (siehe oben). Sonst geht es über das Menü.
const ANDROID_ANLEITUNG = 'Im Browser oben rechts auf das Menü (⋮) tippen, dann „Zum Startbildschirm hinzufügen“ oder „App installieren“.';

function karten() {
  const liste = [
    { symbol: '👋', titel: 'Willkommen beim Preisfinder', text: 'Mit wenigen Klicks zum richtigen Preis.' },
    { symbol: '👕', titel: '1. Kleidungsstück auswählen', text: 'Über die Oberkategorie oder die alphabetische Liste den Grundpreis ermitteln.' },
    { symbol: '🏷️', titel: '2. Marke und Material', text: 'Marken und edle Stoffe geben einen Aufschlag.' },
    { symbol: '💶', titel: 'Der Preis steht immer unten', text: 'Er rechnet bei jedem Schritt mit. Antippen zeigt, wie der Preis zustande kommt.' },
    { symbol: '🎤', titel: 'Suchen oder sprechen', text: 'Unten auf „Sprechen“ tippen und zum Beispiel „Esprit Bluse“ sagen. Ungefähre Namen und Tippfehler versteht die Suche auch.' },
    { symbol: '👈', titel: 'Zurück mit einem Wisch', text: 'Vom linken Rand nach rechts wischen, und du bist eine Seite zurück. Oder unten auf „Zurück“.' },
  ];
  if (!alsApp()) {
    liste.push(istIOS
      ? { symbol: '📲', titel: 'Als App auf dem Home-Bildschirm', text: 'Im Browser unten auf Teilen tippen (das Quadrat mit dem Pfeil nach oben), dann „Zum Home-Bildschirm“. So startet der Preisfinder wie eine App und funktioniert auch ohne Internet.' }
      : { symbol: '📲', titel: 'Als App auf dem Home-Bildschirm', text: 'So startet der Preisfinder wie eine App und funktioniert auch ohne Internet.', installieren: true });
  }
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
      h('p', {}, k.installieren && !installieren ? `${ANDROID_ANLEITUNG} ${k.text}` : k.text),
      k.installieren && installieren && h('button', { type: 'button', class: 'knopf knopf-haupt', onclick: async () => { installieren.prompt(); await installieren.userChoice.catch(() => {}); installieren = null; fertig(); } }, 'Jetzt installieren'),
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
