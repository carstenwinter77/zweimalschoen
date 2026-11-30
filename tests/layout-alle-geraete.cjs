const { chromium } = require('playwright');
const breiten = process.env.QUER ? [[667,375],[740,360],[800,360],[844,390],[915,412],[932,430]] : [320, 360, 375, 384, 390, 393, 402, 411, 412, 414, 428, 430, 440, 448, 600, 744, 768, 820, 834, 1024, 1280];
(async () => { const b = await chromium.launch(); let probleme = 0;
for (const schrift of ['normal', 'gross', 'sehr-gross']) for (let w of breiten) {
 let hoch = null; if (Array.isArray(w)) { hoch = w[1]; w = w[0]; }
 const mobil = w < 600 || !!hoch;
 const c = await b.newContext({ viewport: { width: w, height: hoch ?? (mobil ? 900 : 1000) }, isMobile: mobil, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block',
   userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1' });
 const p = await c.newPage();
 await p.addInitScript((s) => { localStorage.setItem('zms:einfuehrung', '1'); localStorage.setItem('zms:gruss-tag', new Date().toLocaleDateString('sv-SE')); localStorage.setItem('zms:ansicht', JSON.stringify({ schrift: s })); }, schrift);
 await p.goto('http://localhost:8080/'); await p.waitForSelector('.ordner-ober'); await p.waitForTimeout(150);
 const pruef = () => p.evaluate(() => { const aus = []; for (const k of document.querySelectorAll('.kachel')) { const r = k.getBoundingClientRect(); if (!r.width) continue;
   for (const x of k.querySelectorAll('.kachel-titel, .kachel-unter, img')) { const q = x.getBoundingClientRect(); if (!q.width) continue; if (q.right > r.right + 1 || q.left < r.left - 1 || q.bottom > r.bottom + 1 || x.scrollWidth > x.clientWidth + 1) { aus.push(k.textContent.trim().slice(0, 25)); break; } } }
   const spalten = getComputedStyle(document.querySelector('.ordner-ober') ?? document.querySelector('.ordner-teile .kacheln-kompakt')).gridTemplateColumns.split(' ').length;
   return { aus: [...new Set(aus)], spalten, quer: document.documentElement.scrollWidth > innerWidth }; });
 const a = await pruef();
 await p.locator('.ordner-ober .kachel', { hasText: 'Jacken' }).click(); await p.waitForTimeout(300);
 const t = await pruef();
 const schlecht = a.aus.length || t.aus.length || a.quer || t.quer;
 if (schlecht) probleme++;
 console.log(`${schlecht ? '✗' : '✓'} ${schrift.padEnd(10)} ${String(w).padStart(4)}  Ober ${a.spalten} Spalten ${a.aus.join('|')}  Teile ${t.aus.join('|')}${a.quer || t.quer ? ' QUERSCROLL' : ''}`);
 await c.close(); }
console.log('Probleme:', probleme); await b.close(); })();
