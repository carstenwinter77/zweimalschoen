import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { berechneOrdnerPreis, neuwarePreis, spanne, sucheOrdner } from '../js/ordner.js';

const d = JSON.parse(readFileSync(new URL('../data/preisliste.json', import.meta.url)));
const teil = (name) => d.teile.find((t) => t.name === name) ?? assert.fail(`Teil fehlt: ${name}`);
const marke = (name) => d.marken.find((m) => m.name === name) ?? assert.fail(`Marke fehlt: ${name}`);

test('Ordner-Daten: Umfang und handschriftliche Ergänzungen', () => {
  assert.ok(d.teile.length >= 120);
  assert.ok(d.marken.length >= 550);
  assert.equal(teil('Hose, Outdoor').von, 12);
  assert.deepEqual([teil('Regenjacke, dünn').von, teil('Regenjacke, dünn').bis], [9, 10]);
  assert.equal(teil('Jacke, Outdoor/Funktion').von, 20);
  for (const [n, w] of [['Abercrombie & Fitch', 6], ['Eterna', 10], ['Hallhuber', 10], ['Kauf dich glücklich', 6], ['Madeleine', 14], ['Soyaconcept', 8], ['Waschbär', 8], ['Triangle', 8], ['maison 1, 2, 3 paris', 10]]) {
    assert.equal(marke(n).aufschlag.von, w, n);
  }
  assert.ok(marke('Poetry').absprache);
  assert.ok(!d.marken.some((m) => /uniqlo|rover and lakes/i.test(m.name)), 'durchgestrichene Marken fehlen');
});

test('Doppelte Marken: höherer Wert, A gewinnt', () => {
  assert.equal(d.marken.filter((m) => m.name === 'Mammut').length, 1);
  assert.equal(marke('Mammut').aufschlag.von, 20);
  assert.ok(d.marken.find((m) => /^7 for all mankind$/i.test(m.name)).absprache);
});

test('Voller Markenaufschlag ab 10 €', () => {
  // Hose/Jeans 12 € + Marc O'Polo 20 € = 32 €
  const r = berechneOrdnerPreis(d, { teil: teil('Hose/Jeans lang und 7/8'), marke: marke("Marc O'Polo") });
  assert.equal(r.von, 32);
  assert.equal(r.bis, null);
});

test('Unter 10 € nur der halbe Markenaufschlag', () => {
  // Bluse kurzarm 7 € + halbe edc by Esprit (8 → 4) = 11 €
  assert.equal(berechneOrdnerPreis(d, { teil: teil('Bluse, kurzarm'), marke: marke('edc by Esprit') }).von, 11);
});

test('Strick und Sweatshirt/Hoodie immer halber Aufschlag', () => {
  // Strickjacke dick 10,50 € + halbe Marc O'Polo (20 → 10) = 20,50 €
  assert.equal(berechneOrdnerPreis(d, { teil: teil('Strickjacke, -pullover, dick'), marke: marke("Marc O'Polo") }).von, 20.5);
  // Sweatshirt mit Kapuze 10 € + halbe Adidas (12 → 6) = 16 €
  assert.equal(berechneOrdnerPreis(d, { teil: teil('Sweatshirt, -jacke m. Kapuze'), marke: marke('Adidas') }).von, 16);
});

test('Absprache: kein Aufschlag, Hinweis auf Google Lens', () => {
  const r = berechneOrdnerPreis(d, { teil: teil('Mantel, dick/Winter, Übergang'), marke: marke('Moncler') });
  assert.equal(r.von, 28);
  assert.ok(r.hinweise.some((h) => /Google Lens/.test(h)));
});

test('Material anteilig', () => {
  // Pullover dick 10,50 € + 50 % Cashmere (12 → 6) = 16,50 €; ohne Marke
  assert.equal(berechneOrdnerPreis(d, { teil: teil('Strickjacke, -pullover, dick'), materialien: { cashmere: 50 } }).von, 16.5);
  // Mantel 28 € + 100 % Seide 10 + Daunen 30 % (3) = 41 €
  assert.equal(berechneOrdnerPreis(d, { teil: teil('Mantel, dick/Winter, Übergang'), materialien: { seide: 100, daunen: 30 } }).von, 41);
});

test('Spannen bleiben Spannen, „ab“ bleibt „ab“', () => {
  // Kleid gefüttert 14–18 € + Comma 10 € = 24–28 €
  const r = berechneOrdnerPreis(d, { teil: teil('Kleid, gefüttert'), marke: marke('Comma') });
  assert.deepEqual([r.von, r.bis], [24, 28]);
  // Regenjacke dünn 9–10 €: bei 9 € halber, bei 10 € voller Aufschlag (Bench 8) → 13–18 €
  const r2 = berechneOrdnerPreis(d, { teil: teil('Regenjacke, dünn'), marke: marke('Bench') });
  assert.deepEqual([r2.von, r2.bis], [13, 18]);
  const r3 = berechneOrdnerPreis(d, { teil: teil('Kleid, festlich') });
  assert.equal(r3.ab, true);
  assert.equal(spanne(r3.von, r3.bis, r3.ab), 'ab 24,00 €');
});

test('Neuware: 1/3 vom Neupreis, auf 0,50 € abgerundet (keine Ordner-Tabelle mehr)', () => {
  assert.deepEqual(neuwarePreis(d, 49.99), { preis: 16.5 });
  assert.deepEqual(neuwarePreis(d, 119.99), { preis: 39.5 });
  assert.deepEqual(neuwarePreis(d, 31), { preis: 10 });
  assert.equal(d.neuware, undefined);
});

test('Suche findet Teile und Marken', () => {
  assert.equal(sucheOrdner(d.marken, 'marc o')[0].name, "Marc O'Polo");
  assert.ok(sucheOrdner(d.teile, 'jeans').some((t) => t.name === 'Jeansjacke'));
});

test('Anteil vom Neupreis einstellbar (Vorgabe 1/3)', async () => {
  const { anteilText } = await import('../js/ordner.js');
  assert.equal(anteilText(d), '1/3');
  const d40 = { ...d, regeln: { ...d.regeln, neuwareAnteil: 40 } };
  // 39,99 € → 40 % = 15,99 → abgerundet 15,50 €
  assert.deepEqual(neuwarePreis(d40, 39.99), { preis: 15.5 });
  assert.equal(anteilText(d40), '40 %');
  const d35 = { ...d, regeln: { ...d.regeln, neuwareAnteil: 35 } };
  assert.equal(neuwarePreis(d35, 100).preis, 35);
});

test('Neuware und Lens: Mindestpreis 0,50 € (Carsten 29.11.2026)', () => {
  assert.deepEqual(neuwarePreis(d, 0.99), { preis: 0.5, mindest: true });
  assert.deepEqual(neuwarePreis(d, 1.49), { preis: 0.5, mindest: true });
  assert.deepEqual(neuwarePreis(d, 1.5), { preis: 0.5 });
  assert.deepEqual(neuwarePreis(d, 3), { preis: 1 });
});
