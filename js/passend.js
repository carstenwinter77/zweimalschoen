// Carsten 29.11.2026: In Schaltflächen keine Wörter trennen. Passt ein langes Wort (z. B. „Nachtwäsche“
// bei sehr großer Schrift auf einem kleinen Handy) nicht in die Kachel, wird nur dieser Titel etwas kleiner.
const KLEINSTER = 0.62;

function passe(el) {
  el.style.fontSize = '';
  el.style.overflowWrap = '';
  const breite = el.clientWidth;
  if (!breite || el.scrollWidth <= breite + 1) return;
  const basis = parseFloat(getComputedStyle(el).fontSize);
  let faktor = Math.max(KLEINSTER, (breite / el.scrollWidth) * 0.98);
  el.style.fontSize = `${(basis * faktor).toFixed(2)}px`;
  for (let i = 0; i < 4 && el.scrollWidth > el.clientWidth + 1 && faktor > KLEINSTER; i++) {
    faktor = Math.max(KLEINSTER, faktor * 0.93);
    el.style.fontSize = `${(basis * faktor).toFixed(2)}px`;
  }
  // Notfall: lieber im Wort umbrechen als über den Rand laufen.
  if (el.scrollWidth > el.clientWidth + 1) el.style.overflowWrap = 'anywhere';
}

let geplant = false;
export function passeTitelAn() {
  if (geplant) return;
  geplant = true;
  requestAnimationFrame(() => {
    geplant = false;
    document.querySelectorAll('.kachel-titel').forEach(passe);
  });
}

export function beobachteTitel(wurzel = document.body) {
  new MutationObserver(passeTitelAn).observe(wurzel, { childList: true, subtree: true });
  addEventListener('resize', passeTitelAn);
  document.fonts?.ready.then(passeTitelAn);
  passeTitelAn();
}
