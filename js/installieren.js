// „Als App auf den Home-Bildschirm“: Hinweis oben beim ersten Öffnen und Anleitung passend zu Gerät und Browser.
// Wegklicken merkt sich die App (localStorage und Cookie). Als installierte App erscheint der Hinweis nie.
// Die Anleitung ist jederzeit unter Einstellungen › Als App installieren erreichbar.
import { h, leere } from './dom.js';

const SCHLUESSEL = 'zms:install-hinweis';
let angebot = null; // Chrome, Edge, Samsung: echtes Installieren-Fenster des Browsers
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); angebot = e; document.dispatchEvent(new Event('zms:installierbar')); });
addEventListener('appinstalled', () => { merkeWeg(); document.querySelector('.install-hinweis')?.remove(); });

const ua = navigator.userAgent;
export const istIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const istIPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const istAndroid = /Android/i.test(ua);
export const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;

/** Welches Gerät und welcher Browser? Ergebnis steuert Überschrift und Schritte. */
export function erkenneGeraet() {
  const inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|TikTok|GSA\//.test(ua);
  if (istIOS) {
    const geraet = istIPad ? 'iPad' : 'iPhone';
    if (inApp) return { id: 'ios-inapp', geraet, browser: 'einer App' };
    if (/CriOS/.test(ua)) return { id: 'ios-chrome', geraet, browser: 'Chrome' };
    if (/FxiOS/.test(ua)) return { id: 'ios-firefox', geraet, browser: 'Firefox' };
    if (/EdgiOS/.test(ua)) return { id: 'ios-edge', geraet, browser: 'Edge' };
    if (/OPiOS|OPT\//.test(ua)) return { id: 'ios-andere', geraet, browser: 'Opera' };
    return { id: 'ios-safari', geraet, browser: 'Safari' };
  }
  if (istAndroid) {
    const geraet = /Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet';
    if (inApp || /; wv\)/.test(ua)) return { id: 'android-inapp', geraet, browser: 'einer App' };
    if (/SamsungBrowser/.test(ua)) return { id: 'android-samsung', geraet, browser: 'Samsung Internet' };
    if (/Firefox/.test(ua)) return { id: 'android-firefox', geraet, browser: 'Firefox' };
    if (/EdgA/.test(ua)) return { id: 'android-edge', geraet, browser: 'Edge' };
    if (/OPR|Opera/.test(ua)) return { id: 'android-opera', geraet, browser: 'Opera' };
    return { id: 'android-chrome', geraet, browser: 'Chrome' };
  }
  const geraet = /Mac/.test(navigator.platform) ? 'Mac' : 'Computer';
  if (/Edg\//.test(ua)) return { id: 'desktop-edge', geraet, browser: 'Edge' };
  if (/Firefox/.test(ua)) return { id: 'desktop-firefox', geraet, browser: 'Firefox' };
  if (/Chrome|Chromium/.test(ua)) return { id: 'desktop-chrome', geraet, browser: 'Chrome' };
  if (/Safari/.test(ua) && /Mac/.test(navigator.platform)) return { id: 'mac-safari', geraet, browser: 'Safari' };
  return { id: 'desktop-andere', geraet, browser: 'deinem Browser' };
}

const TEILEN = '(das Quadrat mit dem Pfeil nach oben ⬆️)';
const SCHRITTE = {
  'ios-safari': [
    `Unten in der Leiste auf „Teilen“ tippen ${TEILEN}. Beim iPad ist es oben rechts. Siehst du es nicht, zuerst auf die drei Punkte ⋯ tippen.`,
    'In der Liste etwas nach unten wischen und „Zum Home-Bildschirm“ antippen.',
    'Oben rechts auf „Hinzufügen“ tippen. Fertig: Der Preisfinder liegt jetzt als App auf dem Home-Bildschirm.',
  ],
  'ios-chrome': [
    `Oben rechts in der Adresszeile auf „Teilen“ tippen ${TEILEN}.`,
    '„Zum Home-Bildschirm“ antippen. Steht es nicht da, unten auf „Mehr“ oder „Bearbeiten“ tippen.',
    'Auf „Hinzufügen“ tippen.',
  ],
  'ios-firefox': [
    'Unten rechts auf das Menü ☰ tippen.',
    `„Teilen“ antippen ${TEILEN}.`,
    '„Zum Home-Bildschirm“ wählen und „Hinzufügen“ tippen.',
  ],
  'ios-edge': [
    'Unten in der Mitte auf das Menü ⋯ tippen.',
    `„Teilen“ antippen ${TEILEN}.`,
    '„Zum Home-Bildschirm“ wählen und „Hinzufügen“ tippen.',
  ],
  'ios-andere': [
    'Den Preisfinder am besten in Safari öffnen: Adresse kopieren und in Safari einfügen.',
    `Dort unten auf „Teilen“ tippen ${TEILEN}, dann „Zum Home-Bildschirm“ und „Hinzufügen“.`,
  ],
  'ios-inapp': [
    'Du bist gerade in einer anderen App (z. B. WhatsApp). Von dort geht es nicht.',
    'Oben oder unten auf das Menü (⋯ oder Kompass) tippen und „In Safari öffnen“ wählen.',
    `In Safari unten auf „Teilen“ tippen ${TEILEN}, dann „Zum Home-Bildschirm“ und „Hinzufügen“.`,
  ],
  'android-chrome': [
    'Oben rechts auf die drei Punkte ⋮ tippen.',
    '„Zum Startbildschirm hinzufügen“ oder „App installieren“ antippen.',
    'Mit „Installieren“ oder „Hinzufügen“ bestätigen. Fertig: Der Preisfinder liegt jetzt auf dem Startbildschirm.',
  ],
  'android-samsung': [
    'Unten rechts auf das Menü ☰ tippen.',
    '„Seite hinzufügen zu“ (oder „Hinzufügen zu“) antippen.',
    '„Startbildschirm“ wählen und mit „Hinzufügen“ bestätigen.',
  ],
  'android-firefox': [
    'Auf die drei Punkte ⋮ tippen (oben oder unten rechts).',
    '„Installieren“ oder „Zum Startbildschirm hinzufügen“ antippen.',
    'Mit „Hinzufügen“ bestätigen.',
  ],
  'android-edge': [
    'Unten in der Mitte auf das Menü ⋯ tippen.',
    '„Zum Telefon hinzufügen“ oder „App installieren“ antippen.',
    'Mit „Installieren“ bestätigen.',
  ],
  'android-opera': [
    'Oben rechts auf die drei Punkte ⋮ tippen.',
    '„Zum Startbildschirm“ (oder „Hinzufügen zu … Startbildschirm“) antippen.',
    'Mit „Hinzufügen“ bestätigen.',
  ],
  'android-inapp': [
    'Du bist gerade in einer anderen App (z. B. WhatsApp). Von dort geht es nicht.',
    'Oben rechts auf ⋮ tippen und „In Chrome öffnen“ (oder „Im Browser öffnen“) wählen.',
    'In Chrome oben rechts auf ⋮ tippen, dann „Zum Startbildschirm hinzufügen“.',
  ],
  'desktop-chrome': [
    'Rechts in der Adresszeile auf das Symbol „Installieren“ klicken (Bildschirm mit Pfeil).',
    'Oder: Menü ⋮ oben rechts › „Streamen, speichern und teilen“ › „Seite als App installieren“.',
    'Mit „Installieren“ bestätigen. Der Preisfinder öffnet sich dann in einem eigenen Fenster.',
  ],
  'desktop-edge': [
    'Rechts in der Adresszeile auf das Symbol „App verfügbar“ klicken.',
    'Oder: Menü ⋯ oben rechts › „Apps“ › „Diese Website als App installieren“.',
    'Mit „Installieren“ bestätigen.',
  ],
  'mac-safari': [
    'Oben in der Menüleiste auf „Ablage“ klicken.',
    '„Zum Dock hinzufügen …“ wählen (ab macOS Sonoma).',
    'Mit „Hinzufügen“ bestätigen. Der Preisfinder liegt dann im Dock.',
  ],
  'desktop-firefox': [
    'Firefox kann Websites auf dem Computer nicht als App installieren.',
    'Am einfachsten ein Lesezeichen setzen: Strg + D (Mac: ⌘ + D).',
    'Oder den Preisfinder in Chrome oder Edge öffnen, dort lässt er sich installieren.',
  ],
  'desktop-andere': [
    'Am einfachsten ein Lesezeichen setzen: Strg + D (Mac: ⌘ + D).',
    'In Chrome oder Edge lässt sich der Preisfinder als App installieren.',
  ],
};

function weg() {
  try { if (localStorage.getItem(SCHLUESSEL)) return true; } catch { /* weiter */ }
  return document.cookie.split('; ').some((c) => c.startsWith('zms_install_hinweis='));
}
function merkeWeg() {
  try { localStorage.setItem(SCHLUESSEL, new Date().toISOString().slice(0, 10)); } catch { /* egal */ }
  try { document.cookie = `zms_install_hinweis=1; max-age=${60 * 60 * 24 * 3650}; path=/; SameSite=Lax`; } catch { /* egal */ }
}

const ziel = (g) => (g.id.startsWith('desktop') || g.id === 'mac-safari' ? 'auf den Computer' : g.id.startsWith('android') ? 'auf den Startbildschirm' : 'auf den Home-Bildschirm');

/** Inhalt der Anleitung (auch für die Einstellungen). */
export function anleitungInhalt(beiFertig) {
  const g = erkenneGeraet();
  const box = h('div', { class: 'install-anleitung' });
  const zeichne = () => leere(box,
    alsApp() ? h('p', { class: 'install-ok' }, '✅ Der Preisfinder ist auf diesem Gerät schon als App installiert.') : [
      h('p', { class: 'install-geraet' }, `Erkannt: ${g.geraet} mit ${g.browser}`),
      angebot && h('button', { type: 'button', class: 'knopf knopf-haupt install-jetzt', onclick: async () => {
        const a = angebot; angebot = null; a.prompt();
        const wahl = await a.userChoice.catch(() => null);
        if (wahl?.outcome === 'accepted') { merkeWeg(); beiFertig?.(); } else zeichne();
      } }, 'Jetzt installieren'),
      angebot && h('p', { class: 'install-oder' }, 'Oder von Hand:'),
      h('ol', { class: 'install-schritte' }, (SCHRITTE[g.id] ?? SCHRITTE['desktop-andere']).map((s) => h('li', {}, s))),
      h('p', { class: 'erklaerung' }, 'Danach startet der Preisfinder wie eine App, ohne Adresszeile, und funktioniert auch ohne Internet.'),
    ]);
  document.addEventListener('zms:installierbar', zeichne);
  zeichne();
  return box;
}

/** Anleitung als eigenes Fenster. */
export function zeigeInstallAnleitung() {
  const g = erkenneGeraet();
  const d = h('dialog', { class: 'blatt install-blatt', 'aria-labelledby': 'install-titel' });
  d.addEventListener('close', () => d.remove(), { once: true });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  leere(d,
    h('div', { class: 'blatt-kopf' }, h('span', { class: 'blatt-griff', 'aria-hidden': 'true' }),
      h('h2', { id: 'install-titel' }, `Als App ${ziel(g)}`),
      h('button', { type: 'button', class: 'loeschen', 'aria-label': 'Schließen', onclick: () => d.close() }, '✕')),
    h('div', { class: 'blatt-inhalt' }, anleitungInhalt(() => { document.querySelector('.install-hinweis')?.remove(); d.close(); })));
  document.body.append(d);
  d.showModal();
}

/** Hinweis oben. Gibt null zurück, wenn er nicht (mehr) gezeigt werden soll. */
export function installHinweis() {
  if (alsApp() || weg()) return null;
  const g = erkenneGeraet();
  const leiste = h('div', { class: 'install-hinweis', role: 'region', 'aria-label': 'Als App installieren' },
    h('button', { type: 'button', class: 'install-hinweis-knopf', onclick: zeigeInstallAnleitung },
      h('span', { class: 'install-hinweis-symbol', 'aria-hidden': 'true' }, '📲'),
      h('span', { class: 'install-hinweis-text' }, h('strong', {}, `Als App ${ziel(g)}`), h('small', {}, 'Tippen, so geht’s')),
      h('span', { class: 'install-hinweis-pfeil', 'aria-hidden': 'true' }, '›')),
    h('button', { type: 'button', class: 'install-hinweis-weg', 'aria-label': 'Hinweis ausblenden', onclick: () => { merkeWeg(); leiste.remove(); } }, '✕'));
  return leiste;
}
