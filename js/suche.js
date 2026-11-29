// Fehlertolerante Suche für Kleidungsstücke und Marken (verträgt Tippfehler und ungefähre Namen).
// Ohne KI: Wörter werden vereinfacht, nach Klang verglichen (Kölner Phonetik), Tippfehler
// über den Abstand zweier Wörter erkannt (Levenshtein) und gängige andere Namen über eine Liste.

/** Kleinbuchstaben, Umlaute ausgeschrieben, Satzzeichen weg. */
export function einfach(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' und ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const kompakt = (text) => einfach(text).replace(/ /g, '');

// Andere Namen, Umgangssprache und häufige Verhörer → Wörter, die in der Liste vorkommen.
const SYNONYME = {
  anorak: 'jacke', parka: 'jacke', blouson: 'jacke', windjacke: 'jacke', daunenjacke: 'jacke winter',
  steppjacke: 'jacke', winterjacke: 'jacke winter', sommerjacke: 'jacke sommer', uebergangsjacke: 'jacke uebergang',
  regenmantel: 'regenjacke', trenchcoat: 'mantel', trench: 'mantel', wintermantel: 'mantel dick winter', coat: 'mantel',
  pulli: 'pullover', pully: 'pullover', sweater: 'pullover', strickpulli: 'strickpullover', rollkragen: 'pullover',
  cardigan: 'strickjacke', hoodie: 'kapuze', hoody: 'kapuze', kapuzenpulli: 'kapuze', kapuzenpullover: 'kapuze', sweatjacke: 'sweatshirt jacke',
  tshirt: 't shirt', shirt: 't shirt', tee: 't shirt', polo: 'polohemd', poloshirt: 'polohemd', longsleeve: 't shirt langarm',
  jeans: 'hose jeans', jeanshose: 'hose jeans', stoffhose: 'hose stoff', chino: 'hose', chinos: 'hose', hosen: 'hose',
  shorts: 'shorts', kurzehose: 'shorts', bermudas: 'bermuda', caprihose: 'hose 3 4', leggings: 'leggins', jogginghose: 'sporthose lang',
  trainingshose: 'sporthose lang', radlerhose: 'sporthose kurz', skihose: 'hose ski', overall: 'jumpsuit', latzhose: 'jumpsuit',
  sakko: 'jackett', jacket: 'jackett', anzug: 'anzug', kostuem: 'kostuem', abendkleid: 'kleid festlich', cocktailkleid: 'kleid festlich',
  sommerkleid: 'kleid', strickkleid: 'kleid strick', minirock: 'rock kurz', maxirock: 'rock lang', midirock: 'rock mittel',
  tunika: 'tunika', hemdbluse: 'bluse', oberhemd: 'hemd', unterwaesche: 'unterhose', slip: 'slip', boxershorts: 'unterhose',
  pyjama: 'schlafanzug', nachtwaesche: 'schlafanzug', badeanzug: 'badeanzug', badeshorts: 'badehose', schal: 'schal', halstuch: 'tuch',
  muetze: 'muetze', beanie: 'muetze', handschuh: 'handschuhe', guertel: 'guertel', schlips: 'krawatte', struempfe: 'strumpfe',
  socke: 'socken', socken: 'socken', strumpfhosen: 'strumpfhose', bettbezug: 'bettwaesche', kissen: 'kissenbezuege',
  tischdecke: 'tischdecken', handtuecher: 'handtuch', lederjacken: 'lederjacke', fleecejacke: 'jacke fleece', weste: 'weste',
  daunenweste: 'weste daune', pullunder: 'pullunder', top: 'top', trainingsjacke: 'trainingsjacke',
};

// Kölner Phonetik: ähnlich klingende deutsche Wörter bekommen denselben Code
// („Esprit“, „Espri“, „Esbrit“ → gleich). Hilft bei Schreibfehlern nach Gehör.
export function klang(wort) {
  const w = kompakt(wort).replace(/[0-9]/g, '');
  if (!w) return '';
  const vok = 'aeijouy';
  let code = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i]; const v = w[i - 1] ?? ''; const n = w[i + 1] ?? '';
    let z = '';
    if (vok.includes(c)) z = '0';
    else if (c === 'h') z = '';
    else if (c === 'b') z = '1';
    else if (c === 'p') z = n === 'h' ? '3' : '1';
    else if (c === 'd' || c === 't') z = 'csz'.includes(n) ? '8' : '2';
    else if ('fvw'.includes(c)) z = '3';
    else if ('gkq'.includes(c)) z = '4';
    else if (c === 'c') {
      if (i === 0) z = 'ahkloqrux'.includes(n) ? '4' : '8';
      else z = 'sz'.includes(v) ? '8' : 'ahkoqux'.includes(n) ? '4' : '8';
    } else if (c === 'x') z = 'ckq'.includes(v) ? '8' : '48';
    else if (c === 'l') z = '5';
    else if (c === 'm' || c === 'n') z = '6';
    else if (c === 'r') z = '7';
    else if ('sz'.includes(c)) z = '8';
    code += z;
  }
  let out = '';
  for (const ch of code) if (ch !== out.at(-1)) out += ch;
  return out[0] + out.slice(1).replace(/0/g, '');
}

/** Ähnlichkeit 0–1 über die Zahl der nötigen Änderungen (Tippfehler, Buchstabendreher). */
export function aehnlich(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const m = a.length; const n = b.length;
  let vor2 = null; let vor = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const jetzt = [i];
    for (let j = 1; j <= n; j++) {
      const k = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(vor[j] + 1, jetzt[j - 1] + 1, vor[j - 1] + k);
      if (vor2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, vor2[j - 2] + 1);
      jetzt.push(d);
    }
    vor2 = vor; vor = jetzt;
  }
  return 1 - vor[n] / Math.max(m, n);
}

const FUELLWOERTER = new Set(['ein', 'eine', 'einen', 'der', 'die', 'das', 'von', 'mit', 'und', 'fuer', 'marke', 'aus', 'in', 'ist', 'es', 'ich', 'habe', 'hier', 'bitte']);

function woerter(text) {
  const out = [];
  for (const w of einfach(text).split(' ')) {
    if (!w || FUELLWOERTER.has(w)) continue;
    const syn = SYNONYME[w];
    out.push({ w, alt: syn ? syn.split(' ') : [] });
  }
  return out;
}

// Wie gut passt ein Suchwort zu einem Wort aus dem Namen?
function wortWert(such, wort) {
  if (!such || !wort) return 0;
  if (such === wort) return 1;
  if (such.length >= 2 && wort.startsWith(such)) return 0.92 - Math.min(0.2, (wort.length - such.length) * 0.02);
  if (such.length >= 4 && wort.includes(such)) return 0.75;
  if (wort.length >= 4 && such.startsWith(wort)) return 0.8;
  const ae = aehnlich(such, wort);
  const kl = such.length >= 3 && wort.length >= 3 && klang(such) === klang(wort) ? 0.82 : 0;
  return Math.max(ae >= 0.7 ? ae * 0.85 : 0, kl);
}

// Vorberechnete Namen, damit die Suche bei 600 Marken flüssig bleibt.
const cache = new WeakMap();
function vorbereitet(x) {
  let v = cache.get(x);
  if (!v) {
    const w = einfach(x.name).split(' ').filter((z) => z.length > 1 && !FUELLWOERTER.has(z));
    v = { w, k: kompakt(x.name), klang: klang(x.name) };
    cache.set(x, v);
  }
  return v;
}

/** Wert 0–1: wie gut passt der Suchtext zu diesem Kleidungsstück oder dieser Marke? */
export function bewerte(x, text, abdeckung = 0.15) {
  const such = woerter(text);
  if (!such.length) return 0;
  const v = vorbereitet(x);
  let summe = 0;
  const getroffen = new Set();
  for (const s of such) {
    let best = 0;
    v.w.forEach((w, i) => {
      let b = wortWert(s.w, w);
      for (const a of s.alt) b = Math.max(b, wortWert(a, w) * 0.9);
      if (b >= 0.7) getroffen.add(i);
      best = Math.max(best, b);
    });
    summe += best;
  }
  // Wie viel vom Namen ist abgedeckt? „Esprit“ passt schlechter zu „edc by Esprit“ als zu „Esprit“.
  const anteil = v.w.length ? getroffen.size / v.w.length : 1;
  let wert = (summe / such.length) * (1 - abdeckung + abdeckung * anteil);
  // Zusammengeschrieben vergleichen: „s oliver“ = „s.Oliver“, „hm“ = „H&M“.
  const k = such.map((s) => s.w).join('');
  if (k.length >= 2) {
    if (k === v.k) wert = Math.max(wert, 1);
    else if (v.k.startsWith(k)) wert = Math.max(wert, 0.9);
    else {
      const ae = aehnlich(k, v.k);
      if (ae >= 0.72) wert = Math.max(wert, ae * 0.88);
      if (k.length >= 4 && klang(k) === v.klang) wert = Math.max(wert, 0.84);
    }
  }
  // Das erste Wort zählt am meisten: „Jacke …“ passt besser zu „anorak“ als „Sweatshirt, -jacke“.
  const erstes = such[0];
  if (v.w[0] && (wortWert(erstes.w, v.w[0]) >= 0.85 || erstes.alt.some((a) => a === v.w[0]))) wert += 0.03;
  // Vintage und Textil nur weiter oben, wenn danach gefragt wird.
  if (x.bereich && x.bereich !== 'teile' && !such.some((s) => s.w === x.bereich)) wert *= 0.9;
  return wert;
}

/** Liste nach Treffer sortiert. Ab `mindestens` gilt etwas als Treffer. */
export function finde(liste, text, mindestens = 0.6, abdeckung) {
  if (!einfach(text)) return [];
  return liste
    // „auch“: weitere Namen derselben Marke (Carsten 29.11.2026: „Esprit“ = „edc by Esprit“).
    .map((x) => ({ x, wert: Math.max(bewerte(x, text, abdeckung), ...(x.auch ?? []).map((n) => bewerte({ ...x, name: n }, text, abdeckung))) }))
    .filter((t) => t.wert >= mindestens)
    .sort((a, b) => b.wert - a.wert || a.x.name.length - b.x.name.length || a.x.name.localeCompare(b.x.name, 'de'));
}

/**
 * Erkennt in einem Satz wie „Esprit Bluse langarm“ Marke und Kleidungsstück zugleich.
 * Probiert jede Wortgruppe als Marke und den Rest als Kleidungsstück.
 * Liefert { teil, marke, wertTeil, wertMarke, wert } oder null.
 */
// Zusammengesetzte Wörter wie „Winterjacke“ oder „Sommerkleid“ in „Jacke Winter“ zerlegen,
// außer das Wort steht so im Ordner (z. B. „Strickjacke“, „Jeansjacke“).
const KOEPFE = ['jacke', 'mantel', 'hose', 'bluse', 'hemd', 'kleid', 'rock', 'shirt', 'pullover', 'pulli', 'weste', 'shorts'];
let namensWoerter = null;
const zusaetze = new Set(); // abgetrennte Vorderteile wie „winter“: nie als Marke deuten
function zerlege(w, daten) {
  namensWoerter ??= new Set(daten.teile.flatMap((t) => einfach(t.name).split(/[ /-]+/)));
  if (namensWoerter.has(w)) return [w];
  // Tippfehler wie „Strikjacke“ nicht zerlegen, wenn es fast so im Ordner steht.
  if (w.length > 6 && [...namensWoerter].some((n) => n.length > 6 && aehnlich(w, n) >= 0.85)) return [w];
  const kopf = KOEPFE.find((k) => w.endsWith(k) && w.length >= k.length + 3);
  if (!kopf) return [w];
  const zusatz = w.slice(0, -kopf.length);
  zusaetze.add(zusatz);
  return [kopf, zusatz];
}

export function erkenne(daten, text) {
  zusaetze.clear();
  const roh = einfach(text).split(' ').filter((w) => w && !FUELLWOERTER.has(w)).flatMap((w) => zerlege(w, daten));
  if (!roh.length) return null;
  const kandidaten = [];
  const teilBest = (rest) => (rest ? finde(daten.teile, rest, 0.62)[0] : null);
  const markeBest = (stueck) => (stueck ? finde(daten.marken, stueck, 0.8, 0.4)[0] : null);
  // nur Kleidungsstück, nur Marke
  const t0 = teilBest(roh.join(' '));
  if (t0) kandidaten.push({ teil: t0.x, wertTeil: t0.wert, marke: null, wertMarke: 0, wert: t0.wert, rest: roh.join(' ') });
  // „Sommerkleid“: passt „Kleid Sommer“ nicht, dann wenigstens „Kleid“.
  if (zusaetze.size) {
    const ohne = roh.filter((w) => !zusaetze.has(w));
    const marken = [];
    for (let i = 0; i < ohne.length; i++) for (let j = i + 1; j <= Math.min(ohne.length, i + 3); j++) {
      if (ohne.slice(i, j).some((w) => KOEPFE.includes(w))) continue;
      const m = markeBest(ohne.slice(i, j).join(' '));
      if (m) marken.push({ m, rest: [...ohne.slice(0, i), ...ohne.slice(j)].join(' ') });
    }
    for (const { m, rest } of [{ m: null, rest: ohne.join(' ') }, ...marken]) {
      const t = teilBest(rest);
      if (t) kandidaten.push({ teil: t.x, wertTeil: t.wert, marke: m?.x ?? null, wertMarke: m?.wert ?? 0, wert: (m ? (m.wert + t.wert) / 2 + 0.02 : t.wert) * 0.95, rest });
    }
    // „Esprit Sommerkleid“: ein übriges Wort ist eine Marke, die nicht im Ordner steht.
    ohne.forEach((w, i) => {
      if (KOEPFE.includes(w) || markeBest(w)) return;
      const rest = ohne.filter((_, k) => k !== i).join(' ');
      const t = rest && teilBest(rest);
      if (t && !finde(daten.teile, w, 0.6).length) kandidaten.push({ teil: t.x, wertTeil: t.wert, marke: null, wertMarke: 0, wert: t.wert * 0.92, fremdeMarke: w, rest });
    });
  }
  const m0 = markeBest(roh.join(' '));
  if (m0) kandidaten.push({ teil: null, wertTeil: 0, marke: m0.x, wertMarke: m0.wert, wert: m0.wert * 0.95 });
  // Kleidungsstück erkannt, aber ein Wort bleibt übrig („Esprit Bluse“): vermutlich eine Marke, die nicht im Ordner steht.
  for (let i = 0; i < roh.length; i++) {
    const rest = roh.filter((_, k) => k !== i).join(' ');
    const t = rest && teilBest(rest);
    if (t && !zusaetze.has(roh[i]) && !KOEPFE.includes(roh[i]) && !markeBest(roh[i]) && !finde(daten.teile, roh[i], 0.6).length) {
      kandidaten.push({ teil: t.x, wertTeil: t.wert, marke: null, wertMarke: 0, wert: t.wert * 0.97, fremdeMarke: roh[i], rest });
    }
  }
  // Wortgruppe als Marke, Rest als Kleidungsstück
  for (let i = 0; i < roh.length; i++) {
    for (let j = i + 1; j <= Math.min(roh.length, i + 3); j++) {
      if (i === 0 && j === roh.length) continue;
      // Abgetrennte Vorderteile und Wörter aus dem Ordner („Kleid“, „Jacke“) sind keine Marken.
      if (roh.slice(i, j).some((w) => zusaetze.has(w) || KOEPFE.includes(w))) continue;
      const m = markeBest(roh.slice(i, j).join(' '));
      if (!m) continue;
      const rest = [...roh.slice(0, i), ...roh.slice(j)].join(' ');
      const t = teilBest(rest);
      if (t) kandidaten.push({ teil: t.x, wertTeil: t.wert, marke: m.x, wertMarke: m.wert, wert: (m.wert + t.wert) / 2 + 0.02, rest });
    }
  }
  kandidaten.sort((a, b) => b.wert - a.wert);
  const best = kandidaten[0];
  if (!best) return null;
  // Allgemeine Wörter wie „Jacke“, „Hose“ oder „Bluse“ passen auf mehrere Kleidungsstücke fast gleich gut.
  // Dann nicht eins raten, sondern alle passenden zur Auswahl geben.
  if (best.teil && best.rest) {
    const treffer = finde(daten.teile, best.rest, 0.62);
    const auswahl = treffer.filter((x) => x.wert >= treffer[0].wert - 0.08).map((x) => x.x);
    if (auswahl.length > 1) { best.mehrdeutig = true; best.auswahl = auswahl.slice(0, 12); }
  }
  return best;
}

// ---------- Nutzung merken (nur auf diesem Gerät) ----------
const NUTZUNG = 'zms:nutzung';
function lies() {
  try { return { teile: {}, marken: {}, zuletzt: [], ...JSON.parse(localStorage.getItem(NUTZUNG) ?? '{}') }; } catch { return { teile: {}, marken: {}, zuletzt: [] }; }
}
/** Nach jedem fertigen Preis aufrufen. */
export function merkeNutzung(teilId, markeId) {
  const n = lies();
  if (teilId) n.teile[teilId] = (n.teile[teilId] ?? 0) + 1;
  if (markeId) n.marken[markeId] = (n.marken[markeId] ?? 0) + 1;
  n.zuletzt = [{ teil: teilId, marke: markeId ?? null }, ...n.zuletzt.filter((z) => z.teil !== teilId || z.marke !== (markeId ?? null))].slice(0, 8);
  try { localStorage.setItem(NUTZUNG, JSON.stringify(n)); } catch { /* egal */ }
}
/** Häufigste Einträge: art 'teile' oder 'marken'. */
export function haeufig(liste, art, anzahl = 6) {
  const n = lies()[art];
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([id]) => liste.find((x) => x.id === id)).filter(Boolean).slice(0, anzahl);
}
export function zuletzt(daten, anzahl = 4) {
  return lies().zuletzt.map((z) => ({ teil: daten.teile.find((t) => t.id === z.teil), marke: z.marke ? daten.marken.find((m) => m.id === z.marke) : null }))
    .filter((z) => z.teil).slice(0, anzahl);
}
