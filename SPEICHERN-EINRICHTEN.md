# Preisliste direkt auf dem Webspace speichern

Solange die App auf GitHub Pages läuft, gibt es kein Speichern auf dem Server: Änderungen werden als Datei
heruntergeladen und `data/preisliste.json` in GitHub ersetzt.

Auf einem Webspace mit PHP (ab 7.4) erscheint in der Preisliste stattdessen **„Für alle Geräte speichern“**.
Die App erkennt das von selbst, sobald die folgenden Schritte erledigt sind.

## Einrichten (einmalig)

1. Alle Dateien der App auf den Webspace laden, also auch `speichern.php`, `nicht-gefunden.php` und `.htaccess`.
2. Ein Passwort ausdenken und daraus einen Hash machen:
   `php -r 'echo password_hash("DEIN-PASSWORT", PASSWORD_DEFAULT), "\n";'`
   (oder Claude bitten, das zu übernehmen).
3. `zugang.beispiel.php` als `zugang.php` kopieren und den Hash bei `$PASSWORT_HASH` eintragen.
   `zugang.php` gehört nur auf den Webspace, nie in GitHub.
4. PHP muss in den Ordner `data/` schreiben dürfen (Rechte 755 für den Ordner, 644 für die Datei reichen meist).

## Was beim Speichern passiert

- Das Passwort wird geprüft. Bei einem falschen Passwort wartet der Server 2 Sekunden (bremst Rateversuche).
- Die Preisliste wird gründlich geprüft (jedes Kleidungsstück mit Namen und Preis, Marken, Material, Regeln).
  Ist etwas unvollständig, wird nichts gespeichert. Dieselben Regeln prüft die App in `js/preisliste-pruefung.js`.
- Jeder Entwurf merkt sich, auf welcher Fassung der Preisliste er beruht. Hat seitdem jemand anderes gespeichert
  (auch per FTP), lehnt der Server ab. So überschreibt auch ein alter Entwurf keine neueren Änderungen.
- Es speichert immer nur eine Person zur selben Zeit (Sperrdatei `data/.speichern.lock`).
- Die bisherige Liste wird nach `data/sicherungen/preisliste-JJJJ-MM-TT-HHMMSS.json` kopiert.
- Erst dann wird die neue `data/preisliste.json` geschrieben. Alle Geräte laden sie innerhalb einer Minute.

Eine alte Sicherung zurückholen: in der Preisliste „Preisliste aus Sicherung wiederherstellen …“ und danach
„Für alle Geräte speichern“.

Die Seite sollte nur über **https** erreichbar sein, damit das Passwort verschlüsselt übertragen wird.

## „Nicht gefunden“-Liste

`nicht-gefunden.php` sammelt die Suchbegriffe ohne Treffer aller Geräte in `data/nicht-gefunden.json`
(entsteht von selbst, braucht dieselben Schreibrechte wie oben). Melden geht ohne Passwort, Ignorieren und Entfernen
nur mit dem Admin-Passwort aus `zugang.php`. Nach „Für alle Geräte speichern“ räumt die App Begriffe auf, die die neue
Liste findet. Gespeichert werden nur Begriff, Anzahl und Datum, keine Geräte oder Personen.
