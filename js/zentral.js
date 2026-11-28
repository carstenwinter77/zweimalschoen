// Zentrale Preisliste: Alle Geräte lesen dieselbe Liste aus einer Datenbank (Supabase).
// Konfiguration in data/zentral.json. Ist dort keine Adresse eingetragen, arbeitet die App wie bisher nur lokal.
//
// Lesen darf jeder (die Preise sind nicht geheim). Speichern geht nur mit dem Schreibschlüssel,
// der einmal pro Gerät im Zahnrad-Bereich eingegeben wird und in der Datenbank hinterlegt ist.

const SCHLUESSEL_KEY = 'zms:schreibschluessel';
const cacheKey = (id) => `zms:zentral:${id}`;
const ausstehendKey = (id) => `zms:ausstehend:${id}`;

let config = null;

function lese(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function schreibe(key, wert) {
  try {
    if (wert == null) localStorage.removeItem(key);
    else localStorage.setItem(key, wert);
  } catch { /* Speicher voll oder gesperrt */ }
}

export async function ladeZentralConfig() {
  try {
    const res = await fetch('data/zentral.json', { cache: 'no-cache' });
    const c = res.ok ? await res.json() : {};
    config = c.url && c.schluessel ? { url: c.url.replace(/\/+$/, ''), schluessel: c.schluessel } : null;
  } catch { config = null; }
  return config;
}

export const zentralAktiv = () => !!config;

function kopf(extra = {}) {
  const h = { apikey: config.schluessel, ...extra };
  // Ältere Supabase-Projekte erwarten den Schlüssel zusätzlich als Bearer-Token.
  if (!config.schluessel.startsWith('sb_')) h.Authorization = `Bearer ${config.schluessel}`;
  return h;
}

async function mitZeitlimit(url, opts = {}, ms = 6000) {
  const ab = new AbortController();
  const t = setTimeout(() => ab.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ab.signal, cache: 'no-store' }); }
  finally { clearTimeout(t); }
}

/** Zuletzt gesehene zentrale Liste dieses Geräts (für Offline-Betrieb). */
export function zwischenstand(filialeId) {
  try { return JSON.parse(lese(cacheKey(filialeId)) ?? 'null'); } catch { return null; }
}

function merke(filialeId, daten, geaendert) {
  schreibe(cacheKey(filialeId), JSON.stringify({ daten, geaendert }));
}

/** Holt die zentrale Liste. Liefert { daten, geaendert } oder null, wenn es noch keine gibt. Wirft bei Netzfehler. */
export async function holeZentral(filialeId) {
  const res = await mitZeitlimit(`${config.url}/rest/v1/preislisten?filiale=eq.${encodeURIComponent(filialeId)}&select=daten,geaendert`,
    { headers: kopf() });
  if (!res.ok) throw new Error(`Zentrale Preisliste nicht erreichbar (${res.status}).`);
  const [zeile] = await res.json();
  if (!zeile) return null;
  merke(filialeId, zeile.daten, zeile.geaendert);
  return zeile;
}

/** Nur der Zeitstempel, um billig auf neue Preise zu prüfen. */
export async function holeZeitstempel(filialeId) {
  const res = await mitZeitlimit(`${config.url}/rest/v1/preislisten?filiale=eq.${encodeURIComponent(filialeId)}&select=geaendert`,
    { headers: kopf() }, 4000);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json())[0]?.geaendert ?? null;
}

export const schreibschluessel = () => lese(SCHLUESSEL_KEY) ?? '';
export const setzeSchreibschluessel = (s) => schreibe(SCHLUESSEL_KEY, s || null);

export async function pruefeSchreibschluessel(s) {
  const res = await mitZeitlimit(`${config.url}/rest/v1/rpc/pruefe_schluessel`, {
    method: 'POST', headers: kopf({ 'Content-Type': 'application/json' }), body: JSON.stringify({ p_schluessel: s }),
  });
  if (!res.ok) throw new Error(`Prüfung fehlgeschlagen (${res.status}).`);
  return (await res.json()) === true;
}

export const istAusstehend = (filialeId) => lese(ausstehendKey(filialeId)) === '1';

/**
 * Speichert die Liste zentral. Ohne Netz oder Schlüssel bleibt sie als „ausstehend“ auf dem Gerät
 * und wird beim nächsten Mal nachgereicht. Liefert { ok, geaendert?, fehler? }.
 */
export function merkeAusstehend(filialeId, daten) {
  merke(filialeId, daten, zwischenstand(filialeId)?.geaendert ?? null);
  schreibe(ausstehendKey(filialeId), '1');
}

export async function speichereZentral(filialeId, daten) {
  merkeAusstehend(filialeId, daten);
  const s = schreibschluessel();
  if (!s) return { ok: false, fehler: 'kein-schluessel' };
  try {
    const res = await mitZeitlimit(`${config.url}/rest/v1/rpc/speichere_preisliste`, {
      method: 'POST', headers: kopf({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_filiale: filialeId, p_daten: daten, p_schluessel: s }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, fehler: /schl(ü|u)ssel/i.test(text) ? 'schluessel-falsch' : `status-${res.status}` };
    }
    const geaendert = await res.json();
    merke(filialeId, daten, geaendert);
    schreibe(ausstehendKey(filialeId), null);
    return { ok: true, geaendert };
  } catch {
    return { ok: false, fehler: 'offline' };
  }
}

export function verwirfAusstehend(filialeId) {
  schreibe(ausstehendKey(filialeId), null);
}
