import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { istGueltigePreisliste, pruefePreisliste } from '../js/preisliste-pruefung.js';

const d = JSON.parse(readFileSync(new URL('../data/preisliste.json', import.meta.url)));
const kopie = () => structuredClone(d);

test('Die gültige Preisliste besteht die Prüfung', () => {
  assert.deepEqual(pruefePreisliste(d), []);
});

test('Kaputte oder leere Dateien werden abgelehnt', () => {
  for (const x of [null, 'text', [], {}, { teile: [] }]) assert.equal(istGueltigePreisliste(x), false);
});

test('Fehlende Regel wird erkannt (sonst rechnet die App „NaN €“)', () => {
  const x = kopie(); delete x.regeln.halberFaktor;
  assert.match(pruefePreisliste(x)[0], /halbe Marke/);
  const y = kopie(); y.regeln.rundung = 0;
  assert.match(pruefePreisliste(y)[0], /Runden/);
});

test('Ungültige Preise und doppelte Kennungen werden mit Namen genannt', () => {
  const x = kopie(); x.teile[0].von = 'abc'; x.teile[2].id = x.teile[1].id; x.teile[3].bis = x.teile[3].von - 1;
  const p = pruefePreisliste(x);
  assert.ok(p.some((t) => t.includes(d.teile[0].name) && t.includes('Grundpreis')));
  assert.ok(p.some((t) => t.includes('doppelt')));
  assert.ok(p.some((t) => t.includes('„bis“-Preis')));
});

test('Marken ohne Aufschlag (nur „A“) sind erlaubt, kaputte Aufschläge nicht', () => {
  const x = kopie(); x.marken.push({ id: 'neu', name: 'Neu', absprache: true });
  assert.equal(istGueltigePreisliste(x), true);
  x.marken.push({ id: 'kaputt', name: 'Kaputt', absprache: false, aufschlag: { von: -1 } });
  assert.match(pruefePreisliste(x)[0], /Marke „Kaputt“/);
});
