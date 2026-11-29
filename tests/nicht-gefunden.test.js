import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gleicherBegriff, gruppiere, merkenswert, schluessel, vorschlaege, wirdGefunden, zaehle } from '../js/nicht-gefunden.js';

const d = JSON.parse(readFileSync(new URL('../data/preisliste.json', import.meta.url)));

test('Schlüssel und was gemerkt wird', () => {
  assert.equal(schluessel('  Nordface! '), 'nordface');
  assert.equal(schluessel('Jäck Wölfskin'), 'jaeck woelfskin');
  assert.ok(merkenswert('Uniqlo'));
  assert.ok(!merkenswert('ab'), 'zu kurz');
  assert.ok(!merkenswert('1234'), 'nur Ziffern');
  assert.ok(schluessel('x'.repeat(80)).length <= 40);
});

test('Zählen: Anzahl, Datum, Marke gewinnt', () => {
  const e = {};
  zaehle(e, 'Uniqlo', 'unbekannt', '2026-11-29T10:00:00Z');
  zaehle(e, 'uniqlo', 'marke', '2026-11-29T11:00:00Z');
  assert.equal(e.uniqlo.anzahl, 2);
  assert.equal(e.uniqlo.art, 'marke');
  assert.equal(e.uniqlo.zuerst, '2026-11-29T10:00:00Z');
  assert.equal(e.uniqlo.zuletzt, '2026-11-29T11:00:00Z');
});

test('Ähnliche Schreibweisen zählen zusammen', () => {
  assert.ok(gleicherBegriff('nordface', 'northface'));
  assert.ok(gleicherBegriff('uniqlo', 'uniklo'));
  assert.ok(!gleicherBegriff('uniqlo', 'poncho'));
  assert.ok(!gleicherBegriff('abc', 'abd'), 'zu kurz zum Raten');
  const g = gruppiere({
    nordface: { text: 'Nordface', art: 'marke', anzahl: 3, zuerst: '2026-11-01', zuletzt: '2026-11-20' },
    northface: { text: 'Northface', art: 'unbekannt', anzahl: 7, zuerst: '2026-11-05', zuletzt: '2026-11-28' },
    poncho: { text: 'Poncho', art: 'unbekannt', anzahl: 1, zuerst: '2026-11-10', zuletzt: '2026-11-10' },
  });
  assert.equal(g.length, 2);
  assert.equal(g[0].text, 'Northface', 'häufigste Schreibweise vorne');
  assert.equal(g[0].anzahl, 10);
  assert.equal(g[0].art, 'marke');
  assert.equal(g[0].zuerst, '2026-11-01');
  assert.deepEqual(g[0].schluessel.sort(), ['nordface', 'northface']);
});

test('Gefunden wird, was die Suche findet', () => {
  assert.ok(wirdGefunden(d, 'Esprit'));
  assert.ok(wirdGefunden(d, 'Jack Wolfskin'));
  assert.ok(wirdGefunden(d, 'Bluse'));
  assert.ok(!wirdGefunden(d, 'Uniqlo'));
  assert.ok(!wirdGefunden(d, 'Kuscheltier'));
});

test('Aufnehmen als anderer Name: danach gefunden', () => {
  const kopie = structuredClone(d);
  assert.ok(!wirdGefunden(kopie, 'Bolero'));
  kopie.teile.find((t) => /jacke, dünn/i.test(t.name)).auch = ['Bolero'];
  assert.ok(wirdGefunden(kopie, 'Bolero'));
  kopie.marken.push({ id: 'uniqlo', name: 'Uniqlo', absprache: false, aufschlag: { von: 3 } });
  assert.ok(wirdGefunden(kopie, 'Uniqlo'));
});

test('Vorschläge für „anderer Name für …“', () => {
  const v = vorschlaege(d, 'Jack Wolfsskin');
  assert.ok(v.some((x) => x.art === 'marke' && x.x.name === 'Jack Wolfskin'), JSON.stringify(v.map((x) => x.x.name)));
});
