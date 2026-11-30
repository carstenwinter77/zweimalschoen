// Lädt die Preisdaten einer Filiale. Gültig ist immer die Datei im Repository (data/filialen/<id>.json),
// damit alle Geräte dieselben Preise haben. Offline liefert der Service Worker die zuletzt geladene Fassung.
const AKTIVE_FILIALE = 'zms:filiale';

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

export async function ladeDaten(filialeId) {
  // no-cache: beim Browser nachfragen, ob es eine neuere Fassung gibt, statt eine alte aus dem Zwischenspeicher zu nehmen.
  const res = await fetch(`data/filialen/${filialeId}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Preisliste für ${filialeId} konnte nicht geladen werden.`);
  return res.json();
}

/** Alte, nur lokal gespeicherte Preis-Änderungen aus früheren Entwürfen der App entfernen. */
export function raeumeAlteLokaleDatenAuf() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('zms:daten:'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* egal */ }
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
