// Lädt die Preisdaten einer Filiale. Änderungen aus dem Admin-Bereich werden
// lokal auf dem Gerät gespeichert und überlagern die Datei aus dem Repository.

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

/** Liefert { daten, lokalGeaendert }. */
export async function ladeDaten(filialeId) {
  const standard = await ladeStandardDaten(filialeId);
  const lokal = lese(schluessel(filialeId));
  if (lokal) {
    try {
      const daten = JSON.parse(lokal);
      // Lokale Änderungen nur übernehmen, wenn sie zum aktuellen Datenformat passen.
      if (daten.version === standard.version) return { daten, lokalGeaendert: true };
    } catch { /* kaputt, Standard nehmen */ }
  }
  return { daten: standard, lokalGeaendert: false };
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
