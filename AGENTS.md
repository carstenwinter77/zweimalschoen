# Hinweise für KI-Assistenten

Bitte zuerst die [README.md](README.md) lesen. Sie ist die Übergabe-Doku des Zweimalschön-Preisfinders:
Aufbau, Preisberechnung, Dateien, Sicherheit und die verbindlichen Entscheidungen (Abschnitt 11).

Kurz das Wichtigste:
- Reines HTML/CSS/JS ohne Build und ohne Abhängigkeiten. Keine KI, kein Tracking, keine Fremddienste in der App.
- Preislogik nur in `js/ordner.js`, mit Tests (`npm test`).
- Bei jeder Änderung an App-Dateien `VERSION` in `sw.js` hochzählen.
- Format von `data/preisliste.json` geändert: `js/preisliste-pruefung.js` und `speichern.php` gemeinsam anpassen.
- `zugang.php` nie ins Repository.
- Keine Spracheingabe, kein Lens-Abruf über Drittanbieter, keine Silbentrennung in Knöpfen, Tablets im Handy-Layout.
- Texte auf Deutsch und im Du.
- README aktualisieren, wenn sich Verhalten oder Dateien ändern.
