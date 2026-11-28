import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { berechnePreis, buchstabe, materialAufschlag, materialienFuer, roundPrice, sucheMarken, stufeFuer } from '../js/pricing.js';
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

test('Formel: Grundpreis der Art + Aufschläge, dann Zustand', () => {
  // Übergangsjacke 6 €, Stufe Gehoben +150 %, 90 % Wolle (+20 % bei 100 %) = +18 % → 6 × 2,68 = 16,08 → 16 €
  const r = berechnePreis(daten, { kategorie: 'jacke', art: 'uebergangsjacke', marke: 'marc-o-polo', materialien: { wolle: 90 }, zustand: 'sehr-gut' });
  assert.equal(r.stufe.id, 'gehoben');
  assert.equal(r.preis, 16);
});

test('Günstige Marken und einfache Materialien geben keinen Abzug', () => {
  const ohne = berechnePreis(daten, { kategorie: 'jacke', art: 'lederjacke', marke: 'primark', materialien: {}, zustand: 'sehr-gut' });
  assert.equal(ohne.preis, 12, 'Grundpreis bleibt unverändert');
  for (const s of daten.stufen) assert.ok(s.aufschlag >= 0, s.name);
  for (const m of daten.materialien) assert.ok(m.aufschlag >= 0, m.name);
});

test('Materialaufschlag richtet sich nach dem Anteil', () => {
  assert.equal(materialAufschlag(daten, { wolle: 90 }).prozent, 18);
  assert.equal(materialAufschlag(daten, { wolle: 50 }).prozent, 10);
  assert.equal(materialAufschlag(daten, { wolle: 50, kaschmir: 50 }).prozent, 40);
  const basis = { kategorie: 'pullover', art: 'pullover', marke: 'esprit', zustand: 'sehr-gut' };
  const viel = berechnePreis(daten, { ...basis, materialien: { wolle: 90 } }).rohwert;
  const wenig = berechnePreis(daten, { ...basis, materialien: { wolle: 50 } }).rohwert;
  assert.ok(viel > wenig);
});

test('Teure Marken bekommen deutlich mehr als günstige', () => {
  const basis = { kategorie: 'kleid', art: 'etuikleid', materialien: {}, zustand: 'sehr-gut' };
  const guenstig = berechnePreis(daten, { ...basis, marke: 'primark' }).preis;
  const premium = berechnePreis(daten, { ...basis, marke: 'max-mara' }).preis;
  assert.ok(premium >= guenstig * 4, `${premium} sollte deutlich über ${guenstig} liegen`);
});

test('Fester Listenpreis ersetzt Formel, Zustand wird eingerechnet', () => {
  const r = berechnePreis(daten, { kategorie: 'hose', art: 'jeans', marke: 'levis', produkt: 'levis-501', materialien: { kaschmir: 100 }, zustand: 'gebrauchsspuren' });
  assert.equal(r.preis, 7.5); // 15 € × 0,5, ohne Marken- und Materialaufschlag
});

test('Unbekannte Marke ohne Aufschlag, manuelle Stufe wird respektiert', () => {
  assert.equal(stufeFuer(daten, {}).id, daten.einstellungen.unbekannteMarkeStufe);
  assert.equal(stufeFuer(daten, { stufe: 'gehoben' }).id, 'gehoben');
  const r = berechnePreis(daten, { kategorie: 'shirt', art: 't-shirt', zustand: 'sehr-gut' });
  assert.equal(r.preis, 2);
  assert.ok(r.hinweise.some((h) => h.includes('ohne Markenaufschlag')));
});

test('Luxusmarken erzeugen einen Prüfhinweis', () => {
  const r = berechnePreis(daten, { kategorie: 'tasche', art: 'handtasche', marke: 'gucci', zustand: 'sehr-gut' });
  assert.ok(r.hinweise.some((h) => h.includes('Echtheit')));
});

test('Markensuche ist tolerant bei Schreibweise', () => {
  assert.equal(sucheMarken(daten.marken, 'marc o polo')[0].id, 'marc-o-polo');
  assert.equal(sucheMarken(daten.marken, 'hermes')[0].id, 'hermes');
  assert.equal(sucheMarken(daten.marken, 'h&m')[0].id, 'hm');
  assert.equal(sucheMarken(daten.marken, 'levis')[0].id, 'levis');
});

test('Jede Kategorie hat Arten mit Grundpreis, alle Verweise stimmen', () => {
  for (const k of daten.kategorien) {
    assert.ok(k.arten.length > 0, k.name);
    for (const a of k.arten) assert.ok(Number.isFinite(a.grundpreis), `${k.name}/${a.name}`);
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
  for (const t of ['marken', 'grundpreise', 'stufen', 'produkte', 'materialien', 'zustaende']) {
    const r = importiere(daten, t, exportiere(daten, t));
    assert.deepEqual(r.fehler, [], t);
    const feld = t === 'grundpreise' ? 'kategorien' : t;
    const norm = (liste) => liste.map((x) => (t === 'marken' ? { ...x, haeufig: !!x.haeufig } : x));
    assert.deepEqual(norm(r.daten[feld]), norm(daten[feld]), t);
  }
});

test('Materialimport lehnt Abzüge ab', () => {
  const r = importiere(daten, 'materialien', 'Material;Aufschlag %\nWolle;20 %\nPolyester;-10\n');
  assert.equal(r.anzahl, 1);
  assert.equal(r.fehler.length, 1);
});

test('Marken-Import meldet unbekannte Stufen', () => {
  const r = importiere(daten, 'marken', 'Marke;Stufe\nNeu GmbH;Super-Luxus\nAnders;Günstig\n');
  assert.equal(r.anzahl, 1);
  assert.equal(r.fehler.length, 1);
});

test('Nur realistische Materialien je Art', () => {
  const ids = (k, a) => materialienFuer(daten, k, a).map((m) => m.id);
  assert.ok(!ids('shirt', 't-shirt').includes('leder'), 'kein Leder beim T-Shirt');
  assert.ok(ids('jacke', 'lederjacke').includes('leder'));
  assert.equal(ids('pullover', 'pullover')[0], 'wolle', 'wahrscheinlichstes Material zuerst');
  assert.deepEqual(ids('hose', 'jeans'), [], 'bei Jeans entfällt der Materialschritt');
  for (const k of daten.kategorien) for (const a of k.arten) {
    for (const id of a.materialien) assert.ok(daten.materialien.some((m) => m.id === id), `${a.name}: ${id}`);
  }
});

test('Markenliste: viele Marken, alle in gültigen Stufen, keine Doppelten', () => {
  assert.ok(daten.marken.length >= 300, `nur ${daten.marken.length} Marken`);
  const namen = daten.marken.map((m) => m.name.toLowerCase());
  assert.equal(new Set(namen).size, namen.length);
  const stufen = new Set(daten.stufen.map((s) => s.id));
  for (const m of daten.marken) assert.ok(stufen.has(m.stufe), m.name);
  const aufschlaege = daten.stufen.map((s) => s.aufschlag);
  assert.deepEqual([...aufschlaege].sort((a, b) => a - b), aufschlaege, 'Stufen aufsteigend nach Wertigkeit');
});

test('A–Z-Leiste ordnet Umlaute und Sonderzeichen richtig zu', () => {
  assert.equal(buchstabe('Ölschläger'), 'O');
  assert.equal(buchstabe('& Other Stories'), 'O');
  assert.equal(buchstabe('5th Avenue'), '#');
  assert.equal(buchstabe("'S Max Mara"), 'S');
  assert.equal(buchstabe('esprit'), 'E');
});

test('Neupreis bekannt: ein Drittel als Gebrauchtpreis, ohne Kategorie', () => {
  const r = berechnePreis(daten, { neupreis: 30, neupreisQuelle: 'preisschild' });
  assert.equal(r.preis, 10);
  assert.equal(r.hinweise.length, 0);
  assert.equal(berechnePreis(daten, { neupreis: 59.95 }).preis, 20);
});

test('Neupreis über Google Lens: Drittel mal Zustand, Marke und Material zählen nicht extra', () => {
  const zustand = daten.zustaende.find((z) => z.faktor !== 1);
  const r = berechnePreis(daten, { kategorie: 'jacke', art: daten.kategorien.find((k) => k.id === 'jacke').arten[0].id,
    stufe: 'luxus', materialien: { wolle: 100 }, neupreis: 90, neupreisQuelle: 'lens', zustand: zustand.id });
  assert.equal(r.rohwert, 30 * zustand.faktor);
  assert.ok(r.hinweise.some((t) => t.includes('Google Lens')));
});

test('Anderer Anteil vom Neupreis lässt sich einstellen', () => {
  const d = { ...daten, einstellungen: { ...daten.einstellungen, neupreisAnteil: 25 } };
  assert.equal(berechnePreis(d, { neupreis: 80 }).preis, 20);
});
