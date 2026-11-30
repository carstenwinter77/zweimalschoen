// „Nicht gefunden“-Liste (Carsten 29.11.2026): Suchbegriffe, zu denen die App nichts gefunden hat.
// Die Administration sieht in der Preisliste-Pflege, welche Marken oder Kleidungsstücke im Alltag fehlen,
// sortiert nach Häufigkeit, und übernimmt sie mit einem Tipp in die Liste.
//
// Gespeichert wird nur der Begriff, wie oft und wann er gesucht wurde. Nicht, wer gesucht hat, und nicht das Gerät.
// Ohne Webspace (z. B. GitHub Pages) bleibt die Liste auf dem Gerät. Liegt nicht-gefunden.php auf dem Webspace,
// schickt jedes Gerät seine Begriffe dorthin, und die Administration sieht alle Filialen zusammen.
import { aehnlich, einfach, erkenne, finde, klang } from './suche.js';

const SPEICHER = 'zms:nicht-gefunden';
export const SERVER = 'nicht-gefunden.php';
const MAX_LAENGE = 40;
const MAX_EINTRAEGE = 400;
const SPERRE_MS = 5 * 60 * 1000; // derselbe Begriff zählt auf einem Gerät höchstens alle 5 Minuten einmal

/** Schlüssel eines Begriffs: vereinfacht wie in der Suche („Nordface!“ → „nordface“). */
export function schluessel(text) {
  return einfach(text).slice(0, MAX_LAENGE).trim();
}

/** Lohnt es sich, den Begriff zu merken? Mindestens 3 Zeichen, nicht nur Ziffern. */
export function merkenswert(text) {
  const k = schluessel(text);
  return k.length >= 3 && /[a-z]/.test(k);
}

function lies() {
  try {
    const x = JSON.parse(localStorage.getItem(SPEICHER) ?? '{}');
    return { eintraege: x.eintraege ?? {}, ignoriert: x.ignoriert ?? [], ungesendet: x.ungesendet ?? [] };
  } catch { return { eintraege: {}, ignoriert: [], ungesendet: [] }; }
}
function schreibe(n) {
  // Zu viele Einträge: die seltensten und ältesten fallen weg.
  const liste = Object.entries(n.eintraege);
  if (liste.length > MAX_EINTRAEGE) {
    liste.sort(([, a], [, b]) => b.anzahl - a.anzahl || b.zuletzt.localeCompare(a.zuletzt));
    n.eintraege = Object.fromEntries(liste.slice(0, MAX_EINTRAEGE));
  }
  n.ungesendet = n.ungesendet.slice(-50);
  try { localStorage.setItem(SPEICHER, JSON.stringify(n)); } catch { /* Speicher voll oder gesperrt */ }
}

/** Trägt einen Begriff in eine Liste von Einträgen ein (auf dem Gerät und gleich auf dem Webspace). */
export function zaehle(eintraege, text, art, jetzt = new Date().toISOString()) {
  const k = schluessel(text);
  const e = eintraege[k] ?? { text: text.trim().slice(0, MAX_LAENGE), art, anzahl: 0, zuerst: jetzt, zuletzt: jetzt };
  e.anzahl += 1;
  e.zuletzt = jetzt;
  // „marke“ ist genauer als „unbekannt“: einmal bei den Marken gesucht, bleibt es eine Marke.
  if (art === 'marke') e.art = 'marke';
  eintraege[k] = e;
  return e;
}

/** Einen Begriff festhalten. art: 'marke' (bei den Marken gesucht) oder 'unbekannt' (allgemeine Suche). */
export function melde(text, art = 'unbekannt') {
  if (!merkenswert(text)) return;
  const n = lies();
  const k = schluessel(text);
  const alt = n.eintraege[k];
  if (alt && Date.now() - Date.parse(alt.zuletzt) < SPERRE_MS) return;
  zaehle(n.eintraege, text, art);
  n.ungesendet.push({ schluessel: k, text: text.trim().slice(0, MAX_LAENGE), art });
  schreibe(n);
  sende();
}

// ---------- Vorgemerkt: erst zählen, wenn die Kollegin fertig ist ----------
// Beim Tippen ändert sich der Text laufend. Gezählt wird erst, wenn sie aufhört: Suche schließen, ✕, Enter,
// „Ohne Marke“, ein anderer Schritt oder die App geht in den Hintergrund. So zählen halbe Wörter nicht.
let vorgemerkt = null;
export function vormerken(text, art) { vorgemerkt = merkenswert(text) ? { text, art } : null; }
export function verwerfen() { vorgemerkt = null; }
export function festhalten() {
  if (!vorgemerkt) return;
  const { text, art } = vorgemerkt;
  vorgemerkt = null;
  melde(text, art);
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') festhalten(); });
  addEventListener('pagehide', festhalten);
}

// ---------- Webspace ----------
let serverStatus = null; // Promise<{ aktiv, schutz } | null>
export function pruefeServer() {
  serverStatus ??= (async () => {
    try {
      const res = await fetch(`${SERVER}?status`, { cache: 'no-store' });
      // Auf GitHub Pages wird die .php-Datei als Text ausgeliefert oder fehlt: dann gibt es keinen Webspace.
      const j = res.ok && (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null;
      return j?.aktiv ? j : null;
    } catch { return null; }
  })();
  return serverStatus;
}
let sendetGerade = false;
async function sende() {
  if (sendetGerade || typeof fetch === 'undefined') return;
  if (!(await pruefeServer())) return;
  const n = lies();
  if (!n.ungesendet.length) return;
  sendetGerade = true;
  const begriffe = n.ungesendet.slice(0, 20);
  try {
    const res = await fetch(SERVER, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aktion: 'melden', begriffe }) });
    if (res.ok) {
      const jetzt = lies();
      jetzt.ungesendet = jetzt.ungesendet.slice(begriffe.length);
      schreibe(jetzt);
    }
  } catch { /* später noch einmal */ }
  sendetGerade = false;
  if (lies().ungesendet.length && begriffe.length === 20) sende();
}
// Was beim letzten Mal nicht ankam (z. B. offline), beim nächsten Start schicken.
if (typeof window !== 'undefined') setTimeout(sende, 4000);

/**
 * Die Liste für die Pflege: vom Webspace, sonst von diesem Gerät.
 * Liefert { quelle: 'server' | 'geraet', eintraege: { schluessel: eintrag }, ignoriert: [schluessel] }.
 */
export async function ladeListe() {
  const st = await pruefeServer();
  if (st) {
    try {
      const res = await fetch(`${SERVER}?liste`, { cache: 'no-store' });
      const j = await res.json();
      if (res.ok && j && typeof j.eintraege === 'object') return { quelle: 'server', schutz: !!st.schutz, eintraege: j.eintraege ?? {}, ignoriert: j.ignoriert ?? [] };
    } catch { /* dann die Liste dieses Geräts */ }
  }
  const n = lies();
  return { quelle: 'geraet', eintraege: n.eintraege, ignoriert: n.ignoriert };
}

/**
 * Ändert die Liste: aktion 'ignorieren', 'zurueck' (nicht mehr ignorieren) oder 'entfernen'.
 * Auf dem Webspace braucht das das Admin-Passwort. Liefert true oder wirft einen Fehler mit Text.
 */
export async function aendere(quelle, aktion, schluesselListe, passwort = '') {
  if (!schluesselListe.length) return true;
  if (quelle === 'server') {
    const res = await fetch(SERVER, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aktion, schluessel: schluesselListe, passwort }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) throw new Error(j.fehler ?? `Fehler ${res.status}.`);
    return true;
  }
  const n = lies();
  const menge = new Set(schluesselListe);
  if (aktion === 'ignorieren') n.ignoriert = [...new Set([...n.ignoriert, ...schluesselListe])];
  if (aktion === 'zurueck') n.ignoriert = n.ignoriert.filter((k) => !menge.has(k));
  if (aktion === 'entfernen') {
    for (const k of menge) delete n.eintraege[k];
    n.ignoriert = n.ignoriert.filter((k) => !menge.has(k));
  }
  schreibe(n);
  return true;
}

// ---------- Auswerten ----------

/** Findet die App den Begriff mit dieser Preisliste? Dieselben Schwellen wie die Suche unten in der Leiste. */
export function wirdGefunden(daten, text) {
  if (finde(daten.marken, text, 0.72, 0.3).length) return true;
  if (finde(daten.teile, text, 0.62).length) return true;
  const e = erkenne(daten, text);
  return !!e && !e.fremdeMarke;
}

/** Zwei Schreibweisen desselben Begriffs? („nordface“ und „northface“, „wolfsskin“ und „wolfskin“) */
export function gleicherBegriff(a, b) {
  if (a === b) return true;
  const ka = a.replace(/ /g, ''); const kb = b.replace(/ /g, '');
  if (ka === kb) return true;
  if (Math.min(ka.length, kb.length) < 4) return false;
  if (aehnlich(ka, kb) >= 0.8) return true;
  return Math.min(ka.length, kb.length) >= 5 && klang(ka) === klang(kb);
}

/**
 * Fasst ähnliche Schreibweisen zusammen und zählt sie zusammen.
 * Liefert Gruppen { text, art, anzahl, zuerst, zuletzt, schluessel: [...], varianten: [{ text, anzahl }] }.
 */
export function gruppiere(eintraege) {
  const liste = Object.entries(eintraege).map(([k, e]) => ({ k, ...e }))
    .sort((a, b) => b.anzahl - a.anzahl || a.k.localeCompare(b.k));
  const gruppen = [];
  for (const e of liste) {
    const g = gruppen.find((x) => x.schluessel.some((k) => gleicherBegriff(k, e.k)));
    if (g) {
      g.anzahl += e.anzahl;
      g.schluessel.push(e.k);
      g.varianten.push({ text: e.text, anzahl: e.anzahl });
      if (e.zuerst < g.zuerst) g.zuerst = e.zuerst;
      if (e.zuletzt > g.zuletzt) g.zuletzt = e.zuletzt;
      if (e.art === 'marke') g.art = 'marke';
    } else {
      gruppen.push({ text: e.text, art: e.art, anzahl: e.anzahl, zuerst: e.zuerst, zuletzt: e.zuletzt,
        schluessel: [e.k], varianten: [{ text: e.text, anzahl: e.anzahl }] });
    }
  }
  return gruppen;
}

/** Ähnlichste Marken und Kleidungsstücke als Vorschlag für „Ist ein anderer Name für …“. */
export function vorschlaege(daten, text, anzahl = 3) {
  const m = finde(daten.marken, text, 0.45, 0.2).map((t) => ({ art: 'marke', x: t.x, wert: t.wert }));
  const t = finde(daten.teile, text, 0.45).map((x) => ({ art: 'teil', x: x.x, wert: x.wert }));
  return [...m, ...t].sort((a, b) => b.wert - a.wert).slice(0, anzahl);
}
