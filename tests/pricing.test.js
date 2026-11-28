import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { berechnePreis, roundPrice, sucheMarken, stufeFuer } from '../js/pricing.js';
import { importiere, exportiere, parseCSV, zahl } from '../js/csv.js';

const daten = JSON.parse(readFileSync(new URL('../data/filialen/hildesheim.json', import.meta.url)));
const rundung = daten.einstellungen.rundung;

test('Rundung auf Ladenpreise', () => {
  assert.equal(roundPrice(7.3, rundung), 7.5);
  assert.equal(roundPrice(7.2, rundung), 7);
  assert.equal(roundPrice(13.4, rundung), 13);
  assert.equal(roundPrice(63, rundung), 65);
  assert.equal(roundPrice(0.2, rundung, 1), 1, 'Mindestpreis greift');
});

test('Formel: Grundpreis × Material × Zustand', () => {
  // Jacke, Mittel (12 €), Wolle ×1,2, Gut ×0,8 = 11,52 → 12 €
  const r = berechnePreis(daten, { kategorie: 'jacke', marke: 'esprit', material: 'wolle', zustand: 'gut' });
  assert.equal(r.stufe.id, 'mittel');
  assert.equal(r.preis, 12);
});

test('Teure und günstige Marken bekommen unterschiedliche Preise', () => {
  const basis = { kategorie: 'kleid', material: 'baumwolle', zustand: 'sehr-gut' };
  const guenstig = berechnePreis(daten, { ...basis, marke: 'primark' }).preis;
  const premium = berechnePreis(daten, { ...basis, marke: 'max-mara' }).preis;
  assert.ok(premium > guenstig * 5, `${premium} sollte deutlich über ${guenstig} liegen`);
});

test('Fester Listenpreis hat Vorrang, Zustand wird eingerechnet', () => {
  const r = berechnePreis(daten, { kategorie: 'hose', marke: 'levis', produkt: 'levis-501', material: 'kaschmir', zustand: 'gebrauchsspuren' });
  assert.equal(r.preis, 7.5); // 15 € × 0,5, Material wird ignoriert
});

test('Unbekannte Marke nutzt Standardstufe, manuelle Stufe wird respektiert', () => {
  assert.equal(stufeFuer(daten, {}).id, daten.einstellungen.unbekannteMarkeStufe);
  assert.equal(stufeFuer(daten, { stufe: 'gehoben' }).id, 'gehoben');
  const r = berechnePreis(daten, { kategorie: 'shirt', zustand: 'sehr-gut' });
  assert.ok(r.hinweise.some((h) => h.includes('Standardstufe')));
});

test('Luxusmarken erzeugen einen Prüfhinweis', () => {
  const r = berechnePreis(daten, { kategorie: 'tasche', marke: 'gucci', zustand: 'sehr-gut' });
  assert.ok(r.hinweise.some((h) => h.includes('Echtheit')));
});

test('Markensuche ist tolerant bei Schreibweise', () => {
  assert.equal(sucheMarken(daten.marken, 'marc o polo')[0].id, 'marc-o-polo');
  assert.equal(sucheMarken(daten.marken, 'hermes')[0].id, 'hermes');
  assert.equal(sucheMarken(daten.marken, 'h&m')[0].id, 'hm');
  assert.equal(sucheMarken(daten.marken, 'levis')[0].id, 'levis');
});

test('Jede Kategorie hat für jede Stufe einen Grundpreis', () => {
  for (const k of daten.kategorien) for (const s of daten.stufen) {
    assert.ok(Number.isFinite(k.grundpreise[s.id]), `${k.name}/${s.name}`);
  }
  for (const m of daten.marken) assert.ok(daten.stufen.some((s) => s.id === m.stufe), m.name);
  for (const p of daten.produkte) {
    assert.ok(daten.marken.some((m) => m.id === p.marke), p.id);
    assert.ok(daten.kategorien.some((k) => k.id === p.kategorie), p.id);
  }
});

test('CSV aus deutschem Excel (Semikolon, Dezimalkomma, BOM, Anführungszeichen)', () => {
  const zeilen = parseCSV('﻿Marke;Stufe;Häufig\r\n"Foo; Bar";Gehoben;ja\r\nBaz;mittel;\r\n');
  assert.deepEqual(zeilen[1], ['Foo; Bar', 'Gehoben', 'ja']);
  assert.equal(zahl('12,50 €'), 12.5);
  assert.equal(zahl('1.234,5'), 1234.5);
});

test('CSV-Export und -Import ergeben wieder dieselben Daten', () => {
  for (const t of ['marken', 'grundpreise', 'produkte', 'materialien', 'zustaende']) {
    const r = importiere(daten, t, exportiere(daten, t));
    assert.deepEqual(r.fehler, [], t);
    const feld = t === 'grundpreise' ? 'kategorien' : t;
    const norm = (liste) => liste.map((x) => (t === 'marken' ? { ...x, haeufig: !!x.haeufig } : x));
    assert.deepEqual(norm(r.daten[feld]), norm(daten[feld]), t);
  }
});

test('Marken-Import meldet unbekannte Stufen', () => {
  const r = importiere(daten, 'marken', 'Marke;Stufe\nNeu GmbH;Super-Luxus\nAnders;Günstig\n');
  assert.equal(r.anzahl, 1);
  assert.equal(r.fehler.length, 1);
});
