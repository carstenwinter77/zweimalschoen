# Zweimalschön Preisfinder

Web-App zur Preisfindung für gebrauchte Kleidung in den Zweimalschön-Filialen. Sie ersetzt den Papierordner: Man tippt sich durch **Kategorie → Art → Marke → (Modell) → Material → Zustand** und bekommt am Ende einen Ladenpreis samt Rechenweg.

> **Entwurf für die Filiale Hildesheim.** Alle Preise, Marken und Aufschläge sind **Platzhalter**, bis die echte Preisliste aus dem Ordner eingepflegt ist.

## So funktioniert die Preisberechnung

```
Preis = Grundpreis der Art × (1 + Markenaufschlag % + Materialaufschlag %) × Zustandsfaktor
        → gerundet auf Ladenpreise
```

- **Art**: Jede Kategorie hat Arten mit eigenem Grundpreis (Jacke → Übergangsjacke, Lederjacke, Daunenjacke …). Der Grundpreis gilt für eine günstige Marke im Zustand „Sehr gut“.
- **Marke**: Jede Marke gehört zu einer Preisstufe. Günstige Marken bekommen **keinen Abzug**, teurere Stufen einen **Aufschlag** in Prozent (Platzhalter: Mittel +50 %, Gehoben +150 %, Premium +300 %, Luxus +600 %). Die Liste enthält rund 600 Marken des deutschen Marktes (Mode, Schuhe, Sport, Taschen, Uhren und Schmuck), von Discountern bis Luxus, nach Wertigkeit eingeordnet. Die Einordnung ist ein Vorschlag und sollte von der Filiale geprüft werden.
- **Material**: Je Art werden nur die typischen Materialien angezeigt, das wahrscheinlichste zuerst (kein Leder beim T-Shirt). Gibt es keine, entfällt der Schritt (z. B. Jeans). Nur hochwertige Materialien geben einen **Aufschlag**, verrechnet nach Anteil laut Etikett. Wolle hat +20 % bei 100 %, also ergeben 90 % Wolle +18 % und 50 % Wolle +10 %. Baumwolle, Synthetik und Sonstiges zählen ohne Aufschlag, aber nie als Abzug.
- **Zustand** ist ein Faktor (1,1 = 10 % mehr, 0,5 = halber Preis).
- **Feste Preise** aus dem Ordner (z. B. „Levi's 501 Jeans = 15 €“) ersetzen Grundpreis und Aufschläge. Der Zustand wird trotzdem eingerechnet.
- **Unbekannte Marken** laufen ohne Markenaufschlag. Wer die Marke einschätzen kann, wählt die Stufe direkt.
- **Neupreis bekannt** (z. B. Preisschild): Eigener kurzer Weg gleich auf der Startseite. Neupreis eintragen, der Gebrauchtpreis ist **1/3** davon (in der Preispflege einstellbar, 33,33 % zählt als genau ein Drittel). Marke, Material und Zustand entfallen. Der Preis erscheint schon beim Tippen, ein X leert das Feld für das nächste Teil.
- **Google Lens** für unbekannte Teile: Auf der Startseite („Teil unbekannt“, Erklärung über das „?“) oder im Marken-Schritt („Mit Google Lens suchen“). Das öffnet Google Lens (bzw. eine Google-Shopping-Suche). Den dort gefundenen Neupreis tippt man ab, die Marke optional dazu. Der Preis ist ebenfalls einfach 1/3 vom Neupreis, ohne Aufschläge und ohne Zustand. In der App selbst steckt keine KI, und es wird nichts automatisch von Google ausgelesen (dafür gibt es keine offizielle Schnittstelle).
- **Rundung**: bis 10 € auf 0,50 €, bis 50 € auf 1 €, darüber auf 5 €. Mindestpreis 1 €. Alles einstellbar.
- Bei **Luxusmarken** erscheint ein Hinweis, die Echtheit zu prüfen.

## Bedienung

- Läuft auf **Handy, iPad und Desktop**, jeweils im Hoch- und Querformat. Auf breiten Bildschirmen steht die Auswahl links in einer Seitenleiste, auf dem Handy als Leiste oben.
- Jeder bereits gewählte Schritt lässt sich antippen, um ihn zu ändern.
- **Marken** findet man per Suche oder über die Buchstabenleiste A–Z (zwei Tipps bis zur Marke).
- **Hell oder dunkel**: Die App folgt automatisch der Einstellung des Geräts. Unter „Aa“ lässt sich das Farbschema auch fest auf Hell oder Dunkel stellen.
- **Ansicht und Hilfe** („Aa“ oben rechts): Schrift größer oder sehr groß, hoher Kontrast hell oder dunkel, Vorlesen der Fragen und des Preises, weniger Bewegung und eine kurze Anleitung. Die Einstellung merkt sich jedes Gerät.
- **Auf den Home-Bildschirm legen** (iPad/iPhone: Teilen → „Zum Home-Bildschirm“). Danach funktioniert die App auch **offline**.
- **Zahnrad oben rechts** öffnet die Preispflege (im Entwurf ohne PIN).

## Preisliste pflegen

Im Admin-Bereich lassen sich Marken, Arten mit Grundpreisen, Aufschläge für Preisstufen und Materialien, Zustandsfaktoren, den Anteil vom Neupreis sowie feste Preise ändern. Jede Tabelle kann als **CSV für Excel** heruntergeladen und wieder importiert werden (Semikolon, Dezimalkomma). Vorlagen mit den Platzhalterdaten liegen in [`vorlagen/`](vorlagen/).

Änderungen im Admin-Bereich werden **nur auf dem jeweiligen Gerät** gespeichert. Damit alle Geräte dieselben Preise haben: im Admin-Bereich „JSON herunterladen“ und die Datei im Repository unter `data/filialen/hildesheim.json` ersetzen.

### Echte Liste aus dem Ordner übernehmen

1. Die Tabellen in `vorlagen/` in Excel öffnen und mit den Werten aus dem Ordner füllen (Marken mit Stufe, Arten mit Grundpreis, Aufschläge, feste Preise).
2. Im Admin-Bereich unter „Import / Export“ die CSV-Dateien importieren.
3. „JSON herunterladen“ und ins Repository übernehmen, dabei `"platzhalter": true` auf `false` setzen. Dann verschwindet auch der gelbe Hinweis.

## Weitere Filialen

Jede Filiale hat eine eigene Datei `data/filialen/<id>.json` mit eigenen Preisen, Stufen und Marken. Eine neue Filiale bekommt eine Kopie der Hildesheimer Datei und einen Eintrag in `data/filialen.json`. Eine Filialauswahl in der Oberfläche fehlt im Entwurf noch bewusst.

## Technik

- Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt, keine Abhängigkeiten.
- PWA mit Service Worker (`sw.js`) für den Offline-Betrieb. Bei Änderungen an App-Dateien `VERSION` in `sw.js` erhöhen.
- Design nach zweimalschoen.de: Pflaume `#360125`, Beere `#852767`, Schrift Fira Sans. Im Kopf steht das Original-Logo von zweimalschoen.de (`icons/logo.png`, im Dunkelmodus die helle Variante `icons/logo-hell.png`, mit Freigabe von Zweimalschön).

```bash
npm start   # lokaler Server auf http://localhost:8080
npm test    # Tests für Preislogik und CSV-Import (Node 20+)
```

Für den Einsatz im Laden reicht ein beliebiger statischer Webspace mit HTTPS (z. B. GitHub Pages, Netlify oder der Webspace von zweimalschoen.de).

| Datei | Inhalt |
| --- | --- |
| `js/pricing.js` | Preislogik (ohne Oberfläche, getestet) |
| `js/app.js` | Klick-Ablauf |
| `js/admin.js` | Preispflege |
| `js/csv.js` | CSV-Import und -Export |
| `js/store.js` | Laden der Preisliste aus dem Repository |
| `data/preisliste.json` | **Gültige Preisliste (Ordner-Methode) für alle Filialen** |
| `data/filialen/hildesheim.json` | Preisliste Hildesheim (Platzhalter) | (ausgeblendete neue Methode)

## Eine Preisliste für alle Geräte

Die App nutzt die Ordner-Methode mit **einer überregionalen Preisliste für alle Filialen**: `data/preisliste.json`. Es gibt keine Listen pro Ort. In der Preisliste-Pflege heißt der Download ebenfalls `preisliste.json`.

Geschützter Betrieb hinter einem Verzeichnisschutz (HTTP Basic Auth) ist vorbereitet: Das Manifest wird mit `crossorigin="use-credentials"` geladen, damit Android die App auch mit Passwort installieren kann.

Gültig ist immer die Datei `data/filialen/<filiale>.json` in diesem Repository. Alle Geräte laden sie beim Start und prüfen jede Minute (und beim Zurückkehren in die App) auf eine neue Fassung. Mitten in einer Preisermittlung wird nicht getauscht, erst beim nächsten Teil. Offline gilt die zuletzt geladene Fassung.

Änderungen im Zahnrad-Bereich sind ein Entwurf auf dem jeweiligen Gerät und ändern die Preise im Laden nicht. Zum Übernehmen den Entwurf herunterladen und in GitHub die Datei `data/filialen/<filiale>.json` damit ersetzen (auf github.com: Datei öffnen, „…“ → „Upload files“ oder Stift-Symbol).
