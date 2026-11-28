// Lädt die Preisdaten einer Filiale.
// Mit zentraler Preisliste (data/zentral.json) gilt die Liste aus der Datenbank für alle Geräte.
// Ohne werden Änderungen aus dem Admin-Bereich nur lokal gespeichert und überlagern die Datei aus dem Repository.
import { holeZentral, istAusstehend, ladeZentralConfig, zwischenstand } from './zentral.js';

const AKTIVE_FILIALE = 'zms:filiale';
const schluessel = (filialeId) => `zms:daten:${filialeId}`;

function lese(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function schreibe(key, wert) {
  try {
    if (wert == null) localStorage.removeItem(key);
    else localStorage.setItem(key, wert);
    return true;
  } catch { return false; }
}

export async function ladeFilialen() {
  const res = await fetch('data/filialen.json');
  if (!res.ok) throw new Error('Filialliste konnte nicht geladen werden.');
  return res.json();
}

export function aktiveFiliale(filialen) {
  const gespeichert = lese(AKTIVE_FILIALE);
  const aktiv = filialen.filialen.filter((f) => f.aktiv !== false);
  return aktiv.find((f) => f.id === gespeichert) ?? aktiv.find((f) => f.id === filialen.standard) ?? aktiv[0];
}

export function setzeAktiveFiliale(id) {
  schreibe(AKTIVE_FILIALE, id);
}

export async function ladeStandardDaten(filialeId) {
  const res = await fetch(`data/filialen/${filialeId}.json`);
  if (!res.ok) throw new Error(`Preisliste für ${filialeId} konnte nicht geladen werden.`);
  return res.json();
}

/**
 * Liefert { daten, quelle, geaendert, standardVersion }.
 * quelle: 'zentral' | 'zwischenstand' (zentrale Liste von diesem Gerät, noch nicht neu geprüft) |
 *         'ausstehend' (eigene Änderungen, noch nicht zentral gespeichert) | 'standard' | 'lokal'
 */
export async function ladeDaten(filialeId) {
  const standard = await ladeStandardDaten(filialeId);
  const basis = { standardVersion: standard.version };
  if (await ladeZentralConfig()) {
    const zw = zwischenstand(filialeId);
    if (zw?.daten && istAusstehend(filialeId)) return { ...basis, daten: zw.daten, quelle: 'ausstehend', geaendert: zw.geaendert };
    // Sofort mit dem letzten Stand starten, die App prüft danach im Hintergrund auf neue Preise.
    if (zw?.daten) return { ...basis, daten: zw.daten, quelle: 'zwischenstand', geaendert: zw.geaendert };
    try {
      const z = await holeZentral(filialeId);
      if (z) return { ...basis, daten: z.daten, quelle: 'zentral', geaendert: z.geaendert };
    } catch { /* offline: Standardliste nehmen */ }
    return { ...basis, daten: standard, quelle: 'standard', geaendert: null };
  }
  const lokal = lese(schluessel(filialeId));
  if (lokal) {
    try {
      const daten = JSON.parse(lokal);
      // Lokale Änderungen nur übernehmen, wenn sie zum aktuellen Datenformat passen.
      if (daten.version === standard.version) return { ...basis, daten, quelle: 'lokal', geaendert: null };
    } catch { /* kaputt, Standard nehmen */ }
  }
  return { ...basis, daten: standard, quelle: 'standard', geaendert: null };
}

export function speichereDaten(filialeId, daten) {
  return schreibe(schluessel(filialeId), JSON.stringify(daten));
}

export function verwerfeLokaleAenderungen(filialeId) {
  schreibe(schluessel(filialeId), null);
}

export function download(dateiname, inhalt, typ = 'text/csv;charset=utf-8') {
  const blob = new Blob([inhalt], { type: typ });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: dateiname });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
