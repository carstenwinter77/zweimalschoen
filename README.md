# Zweimalschön Preisfinder

Web-App (PWA) zur Preisfindung für gebrauchte Kleidung in den Läden von Zweimalschön
(Charity-Second-Hand-Läden der Deutschen Kleiderstiftung). Sie ersetzt den Papierordner mit der Preisliste:
Man tippt sich durch **Kleidungsstück → Marke → Material** und bekommt den Ladenpreis samt Rechenweg.

Dieses Dokument ist die **Übergabe-Doku**: Es beschreibt den Stand, den Aufbau, die Regeln und alles,
was man beim Weiterentwickeln beachten muss. Es richtet sich an Menschen und an KI-Assistenten gleichermaßen.

> **Grundregel: Die README wird bei jeder Änderung mitgepflegt.**
> Wer (Mensch oder KI) etwas an der App ändert, aktualisiert im selben Commit auch diese README:
> neue oder geänderte Funktionen, Dateien, Regeln, Einstellungen, Entscheidungen und den Stand oben
> (Datum und Service-Worker-Version). Eine Änderung ohne passende README-Aktualisierung gilt als nicht fertig.
> So bleibt die App jederzeit nachvollziehbar übergebbar (Wunsch von Carsten Winter, 29.11.2026).

> **Stand:** 30.11.2026, Service-Worker-Version `v177` (siehe `sw.js`).
> Entwickelt von Carsten Winter mit Claude (Anthropic). Carsten übergibt die App kostenfrei mit allen Rechten
> und Pflichten an Zweimalschön, ohne Vergütungsansprüche (siehe Umzugsanleitung).

---

## Inhalt

1. [Was die App kann](#1-was-die-app-kann)
2. [Die Preisberechnung (Ordner-Methode)](#2-die-preisberechnung-ordner-methode)
3. [Die Preisliste `data/preisliste.json`](#3-die-preisliste-datapreislistejson)
4. [Technik und Aufbau](#4-technik-und-aufbau)
5. [Dateien im Überblick](#5-dateien-im-überblick)
6. [Laden, Offline-Betrieb und Service Worker](#6-laden-offline-betrieb-und-service-worker)
7. [Preisliste pflegen und auf dem Webspace speichern](#7-preisliste-pflegen-und-auf-dem-webspace-speichern)
8. [Sicherheit und Zugriff](#8-sicherheit-und-zugriff)
9. [Darstellung auf allen Geräten](#9-darstellung-auf-allen-geräten)
10. [Einstellungen und Gerätespeicher](#10-einstellungen-und-gerätespeicher)
11. [Bewusste Entscheidungen (bitte nicht rückgängig machen)](#11-bewusste-entscheidungen-bitte-nicht-rückgängig-machen)
12. [Die ausgeblendete „Neue Methode“](#12-die-ausgeblendete-neue-methode)
13. [Weiterentwickeln: Anleitung](#13-weiterentwickeln-anleitung)
14. [Offene Punkte](#14-offene-punkte)

---

## 1. Was die App kann

**Preis finden**
- **Kategorien**: 12 Oberkategorien (z. B. „Jacken & Mäntel“, „Strick“, „Hosen“) plus **Vintage** und **Textil**,
  alphabetisch, jeweils mit eigenem Bild. Darin die Kleidungsstücke der Ordner-Liste (123 Stück). Die Oberkategorien
  lassen sich in den Einstellungen abschalten, dann erscheint eine lange Liste A–Z. Unter den
  Oberkategorien führt der Knopf „Zeige alle Kleidungsstücke A–Z als Liste an“ mit Listen-Symbol in Beere (Carsten 30.11.2026) zur ganzen Liste.
- **Marke**: 564 Marken aus dem Ordner, per Buchstabenleiste A–Z (auf dem Handy 9 schmale Buchstaben je Zeile, also drei
  Zeilen) oder über die Suche oben rechts im Kopf. Das eigene Suchfeld unter den Buchstaben ist entfernt
  (Carsten 29.11.2026). Über den Buchstaben ein Hinweis mit rundem „i“: „Zum Suchen der Marke den Anfangsbuchstaben
  antippen oder nach unten scrollen.“ (Wortlaut Carsten 30.11.2026) (Satz zu „A“ am 30.11.2026 entfernt, steht schon auf den Kacheln.) Oben eine kleine quadratische **Lupe** (`.lupe-knopf`), daneben „Ohne Marke“
  und „Google Lens“, alle drei auf allen Geräten nebeneinander auf einer Linie (`flex-wrap: nowrap`). Die Lupe ist immer quadratisch und
  genau so hoch wie die beiden Kacheln (ein ResizeObserver gleicht die Breite an die Höhe an, Carsten 29.11.2026). Ein Tipp auf die Lupe klappt an ihrer Stelle ein breites Suchfeld auf
  (statt der drei Knöpfe), das ✕ schließt es wieder und bringt die Knöpfe zurück (Carsten 29.11.2026). Bei sehr großer
  Schrift auf Handys unter 380 px fallen die Icons der beiden Kacheln weg, damit die Titel lesbar bleiben.
- **Material**: Seide, Cashmere, Leinen, Alpaka, Merino, Daunen. Jedes Material ist erst eine schmale Zeile zum Ankreuzen.
  Angekreuzt klappt „Wie viel Prozent?“ mit Schieberegler und Knöpfen (20, 50, 80, 100 %) auf, Vorgabe 100 %.
  Erneutes Antippen nimmt das Material wieder heraus. Handy untereinander, Tablet und Desktop zweispaltig.
  Oben „Kein besonderes Material / Weiter zum Preis“; ist der Knopf breiter als 520 px (Tablet, iPad, Laptop), stehen
  beide Texte in einer Zeile (Container-Abfrage). Der Erklärtext zum Materialaufschlag hat ebenfalls das runde „i“; er besteht seit 30.11.2026 aus einem Satz: „Materialaufschlag bei Seide, Leinen, Cashmere-, Merino-, Alpakawolle und Daunen je nach prozentualem Anteil, z. B. bei 50 % Wolle nur der halbe Aufschlag.“ (Carstens Wortlaut).
  „Kein besonderes Material“ (oben) und „Weiter zum Preis“ (unten) tragen rechts ein abgesetztes, dunkleres Pfeilfeld
  (`pfeilFeld()` in `js/ordner-ansicht.js`, Carsten 29.11.2026, Variante D). Jede Material-Karte hat rechts ebenfalls ein Pfeilfeld
  (hellrosa bei 0 %, lila mit Anteil), das direkt zum Preis führt; bei 0 % gilt dann 100 % dieses Materials (Variante A).
  Auf der Preisseite und bei Neuware/Google Lens
  heißt der Knopf unten „Fertig 🎉 Nächstes Kleidungsstück“, ebenfalls mit Pfeilfeld.
- **Ergebnis**: großer Preis mit Kalenderwoche („KW nn“, freitags und samstags schon die folgende; am Handy grau über
  dem Preisfeld, am Laptop oben rechts im lila Preisfeld, bei Neuware und Google Lens genauso),
  darunter der Rechenweg mit allen Posten und Hinweisen (Spanne, Absprache, Vintage).
- **Neuware mit Etikett**: Neupreis eintippen, Preis = eingestellter Anteil (Vorgabe 1/3).
- **Suche mit Google Lens**: öffnet Google Lens (iPhone: Google-App, Android: Lens-App, Desktop: lens.google.com).
  Den gefundenen Neupreis tippt man ab, gerechnet wird wie bei Neuware.
- **Suchen** (Lupe „Suche“ oben rechts im Kopf, rechts neben „Einstellungen“): fehlertolerant, ohne KI. Erkennt Kleidungsstück und Marke in einem Satz
  („Esprit Bluse“), verträgt Tippfehler (Levenshtein), ähnlichen Klang (Kölner Phonetik), Synonyme und zerlegt
  zusammengesetzte Wörter („Winterjacke“). Allgemeine Wörter („Jacke“) zeigen alle passenden Stücke mit Preis.
- **„Nicht gefunden“-Liste** (Carsten 29.11.2026): Findet eine Suche nichts, merkt sich die App den Begriff, damit die
  Administration sieht, welche Marken oder Kleidungsstücke im Alltag fehlen. Details in [Abschnitt 7](#7-preisliste-pflegen-und-auf-dem-webspace-speichern).
- **Kopf**: links das freigestellte App-Zeichen, nur Kleiderpuppe und Preisschild (`icons/logo-zeichen.svg`, im Dunkelmodus
  `icons/logo-zeichen-hell.svg`; zum Testen, Carsten 29.11.2026), neben dem Schriftzug Zweimalschön.
  Auf sehr kleinen Handys (unter 380 px) mit großer Schrift und bei sehr großer Schrift unter 700 px entfällt das Zeichen,
  damit Einstellungen und Preisliste passen.
  Auf Tablet und Laptop steht daneben „PREISFINDER“ etwa so groß wie der Schriftzug (bis 30 px, mit der Breite wachsend).
- **Nebentexte lesbarer** (Carsten 30.11.2026): Kachel-Unterzeilen (Aufschläge, Preise der Kleidungsstücke), die Aufschläge
  im Material-Schritt, „A = Absprache“ und „Zurück“ unten sind mindestens 15 px groß und in dunklerem Grau
  (`--text-neben`, hell #4a3743, dunkel #ddcbd6; „A = Absprache“ #5e4000 bzw. #ffd77a). Usability-Check dazu:
  https://claude.ai/artifact/2Utww9NUTX3uFDtJEtXK1o (Punkt 4).
- **Schaltflächen mit leichtem 3D-Effekt** (Variante A „Sanfter Schatten“, etwas kräftiger; Carsten 30.11.2026): Alle
  Schaltflächen (Kacheln, Buchstaben, Knöpfe, Lupe, Zurück, Schritt-Chips, Material-Karten, Preisleiste)
  heben sich mit einem weichen Schatten vom Hintergrund ab; beim Antippen wird der Schatten kleiner. Werte als
  `--taste-schatten`, `--taste-schatten-voll` (gefüllte Knöpfe) und `--taste-gedrueckt`, im Dunkelmodus dunklere Schatten
  mit feiner heller Oberkante. Vorschläge A–D: `/mnt/project-files/vorschlaege/tasten-*.png`.
- **Symbole in Beere**: Die Kamera bei „Suche mit Google Lens“ (Welches Kleidungsstück?) und „Google Lens“ (Welche Marke?)
  sowie das Fragezeichen bei „Ohne Marke“ sind eigene SVG-Symbole in Zweimalschön-Beere statt bunter Emojis, passend zur
  Lupe (`beereSymbol()` in `js/ordner-ansicht.js`, Klasse `.symbol-beere`, Farbe `--beere`, im Dunkelmodus hell, Carsten 29.11.2026).
  Die Symbole stehen genau in der Mitte der Kachel, mit gleichem Abstand nach oben und unten (`.kachel-icon:has(> .symbol-beere)`).
- **Großer Preis auf Tablet und iPad**: Ist die Preiskarte auf der Preisseite mindestens 560 px breit (Tablets und iPads,
  hoch und quer), wird der Preis deutlich größer (bis 150 px) und schließt links und rechts ungefähr mit der ersten Zeile
  (Kleidungsstück · Marke) ab. CSS `@container (min-width: 560px)` setzt die Grundgrößen, `gleichBreit()` in
  `js/ordner-ansicht.js` stimmt Zeile und Preis aufeinander ab (Carsten 29.11.2026). Handy und die schmale Preisspalte
  auf dem Laptop bleiben unverändert.
- **Bedienung** (Carsten 30.11.2026): Fußleiste unten über die volle Breite (Ränder bündig mit dem Inhalt) mit „Zurück“ und daneben der Preisleiste (Kleidungsstück, Marke,
  Live-Preis, Antippen zeigt den Rechenweg). Auf der ersten Seite (Oberkategorien) gibt es keine Fußleiste, auch nach
  „Nächstes Kleidungsstück“. Auf Handys und Tablets sind die Schritt-Knöpfe oben schmaler (38 px), gleich breit über die ganze Zeile
  (lange Werte enden mit „…“, bei sehr großer Schrift ohne Nummernkreis) und die Abstände um
  die Überschriften kleiner. Sie hat durchgehend den kräftigen Zweimalschön-Farbton und entfällt auf der
  Preisseite, weil der Preis dort oben groß steht. Vor der Wahl bleibt die Stelle frei. Am Computer (Maus) steht der Preis
  rechts in der Preisspalte. Dort gibt es keine Fußleiste und kein „Zurück“ unten,
  zurück geht es mit dem Pfeil am Titel. Die Suche ist überall oben rechts im Kopf.
  Jeder gewählte Schritt lässt sich antippen und ändern. Die Zurück-Geste des Browsers geht einen Schritt zurück.

**Drumherum**
- **Preisliste pflegen** („Preisliste“ ganz unten in den Einstellungen, seit 30.11.2026 nicht mehr im Kopf (Carsten), „Fertig“ führt zurück; neben der Überschrift der Hinweis „Dieser Bereich ist später
  passwortgeschützt.“ für die Testphase): alle Werte ansehen und als Entwurf ändern, mit Erklärung
  und Live-Rechenbeispiel in jedem Bereich. Siehe [Abschnitt 7](#7-preisliste-pflegen-und-auf-dem-webspace-speichern).
- **Einstellungen** (Zahnrad oben rechts): Hell/Dunkel/Automatisch, Schriftgröße, hoher Kontrast, Vorlesen,
  Haptik, weniger Bewegung, Oberkategorien an/aus, „Häufige Kleidungsstücke anzeigen“, Animationen, Installationshilfe,
  Einführung erneut zeigen, alles zurücksetzen.
- **Kleine Freuden**: Begrüßung beim ersten Start des Tages, „Schöner Fund“ mit Konfetti ab 100 € Endpreis,
  Saison-Animationen übers Jahr (siehe [Abschnitt 10](#10-einstellungen-und-gerätespeicher)).
- **Installierbar** als App auf dem Home-Bildschirm („Zweimalschön“), mit Hinweis und Anleitung je Gerät und Browser.
  Danach läuft sie auch **offline**.
- **Einführung** beim allerersten Start (einmalig, überspringbar).
- **Barrierefreiheit**: axe-Prüfung WCAG 2.2 AA hell und dunkel ohne Verstöße (Stand 28.11.2026).

---

## 2. Die Preisberechnung (Ordner-Methode)

Die App rechnet exakt wie der Papierordner (Preisliste vom 14.03.2025, Markenaufschläge Stand 03/2025).
Code: `js/ordner.js` (ohne Oberfläche, mit Tests in `tests/ordner.test.js`).

```
Preis im Laden = Grundpreis des Kleidungsstücks + Markenaufschlag + Materialaufschlag   (alles in Euro)
                 → gerundet auf 0,50 €
```

**Grundpreis**: fester Euro-Betrag je Kleidungsstück. Manche haben eine Spanne (`von`/`bis`) oder einen „ab“-Preis.

**Markenaufschlag** (fester Euro-Betrag je Marke):
- Grundpreis **ab 10 €**: voller Aufschlag. **Unter 10 €**: halber Aufschlag (`regeln.vollerMarkenaufschlagAb`, `regeln.halberFaktor`).
- **Strick und Sweatshirts/Hoodies** bekommen **immer** den halben Aufschlag (Feld `halbeMarke: true` am Kleidungsstück).
- **Blazer (Jersey, Strick)** bekommt bewusst den **vollen** Aufschlag (Carsten, 29.11.2026).
- „ab“-Preise unter 10 € bekommen den halben Aufschlag. Das ist so gewollt.
- **„A“ = Absprache** (`absprache: true`): kein Aufschlag, stattdessen im Rechenweg der Hinweis „<Marke> steht in der Liste mit „A“ = Absprache. Prüfe den Preis mit Google
  Lens und/oder sprich mit einer Kollegin, wenn du dir nicht sicher bist.“ (Carsten 29.11.2026).
  Preisfeld und Preisleiste sind dann **gelb statt lila** (Preisfindung noch nicht fertig, Carsten 29.11.2026), im Preisfeld
  steht `ABSPRACHE_HINWEIS` (`js/ordner-ansicht.js`), frei nach der Mappe „Bei besonderen Teilen bitte den Preis nach
  fachkundiger Beurteilung gestalten“: „Besonderes Teil: Schau es dir bitte genau an und nimm dir etwas Zeit für die
  Preisrecherche und Absprache.“ (Wortlaut Carsten 29.11.2026, vorher „… leg den Preis mit deinem Fachwissen fest.“) Der Satz steht **fett**, und vor dem Preis (im Preisfeld und in der Preisleiste) steht ein
  **Warndreieck mit Ausrufezeichen** in Beere (`warnZeichen()`, Variante C von sechs Vorschlägen), damit klar ist, dass das noch nicht der richtige Preis ist
  (Carsten 29.11.2026).
- Unbekannte Marke oder „ohne Marke“: kein Aufschlag.
- Doppelte Marken im Ordner: der höhere Wert gilt. Steht eine Marke einmal mit A und einmal ohne, gilt A.
- Zweitnamen über das Feld `auch` (z. B. „edc by Esprit“ und „Esprit“ sind dieselbe Marke).

**Materialaufschlag** (fester Euro-Betrag bei 100 %): Seide 10 €, Cashmere 12 €, Leinen, Alpaka und Merino je 8 €, Daunen 10 €.
Unter 100 % wird **anteilig** gerechnet (50 % Seide = 5 €). Mehrere Materialien werden addiert.

**Spannen**: Hat das Kleidungsstück eine Spanne oder die Marke einen „ab“-Aufschlag, zeigt die App die ganze Spanne
(„14,00 – 18,00 €“). Entschieden wird im Laden nach Zustand und Eindruck.

**Neuware mit Etikett und Google Lens** (`neuwarePreis` in `js/ordner.js`):
- Preis = Neupreis × Anteil (`regeln.neuwareAnteil` in %, fehlt der Wert, gilt **1/3**), **abgerundet** auf 0,50 €.
- **Mindestpreis 0,50 €** (`MINDESTPREIS`), sonst ergäbe ein Neupreis bis 1,49 € null Euro.
- Ohne Marken- und Materialaufschlag.

**Was es nicht gibt**: keinen Zustand (Abzüge für Gebrauchsspuren), keine Listen für Schuhe und Taschen,
keine Preise je Filiale. Bei Vintage kommen Marken- und Materialaufschläge ganz normal dazu.

---

## 3. Die Preisliste `data/preisliste.json`

**Eine überregionale Preisliste für alle Filialen** (Carsten, 29.11.2026). Es gibt keine Listen je Ort.

```jsonc
{
  "version": 1,
  "titel": "Bewährte Methode (Ordner)",
  "stand": "Preisliste HI, GS, PE vom 14.03.2025, Markenaufschläge Stand 03/2025",
  "regeln": {
    "vollerMarkenaufschlagAb": 10,   // ab diesem Grundpreis voller Markenaufschlag
    "halberFaktor": 0.5,             // „halber“ Aufschlag
    "rundung": 0.5,                  // runden auf 0,50 €
    "neuwareAnteil": 40              // optional, in %, fehlt = 1/3 (Standard)
  },
  "hinweise": { "vintage": "…", "besonders": "…", "absprache": "…" },
  "bereiche": [ { "id": "teile", "name": "Kategorie A–Z" }, { "id": "vintage", … }, { "id": "textil", … } ],
  "oberkategorien": [ { "id": "jacken", "name": "Jacken & Mäntel", "teile": ["jacke-fleece", …] } ],
  "teile":   [ { "id": "vintage-pullover-dick", "name": "Pullover dick", "bereich": "vintage", "von": 16, "ab": true, "halbeMarke": true },
               { "id": "jacke-dunn-sommer", "name": "Jacke dünn, Sommer", …, "auch": ["Bolero"] } ],   // „auch“ = andere Namen, optional
  "marken":  [ { "id": "edc-by-esprit", "name": "edc by Esprit", "aufschlag": { "von": 8 }, "auch": ["Esprit"] },
               { "id": "0039-italy", "name": "0039 ITALY", "absprache": true } ],
  "materialien": [ { "id": "seide", "name": "Seide", "aufschlag": 10 } ]
}
```

- Ein Kleidungsstück darf in **beliebig vielen** Oberkategorien stehen.
- Jedes Kleidungsstück braucht ein Bild `icons/ordner/<teil-id>.svg` (siehe [Abschnitt 13](#neues-kleidungsstück-oder-neue-oberkategorie)).
- **Prüfregeln**: `js/preisliste-pruefung.js` (App) und `pruefePreisliste()` in `speichern.php` (Server) prüfen dieselben
  Regeln (Kennungen eindeutig, Preise gültig, Regeln vorhanden …). **Ändert man das Format, beide anpassen.**

---

## 4. Technik und Aufbau

- **Reines HTML, CSS und JavaScript** (ES-Module). Kein Build-Schritt, keine Abhängigkeiten, kein Framework.
- **PWA**: `manifest.webmanifest` + Service Worker `sw.js` für Offline-Betrieb und Installation.
- **Kein Backend nötig** für die Preisfindung. Optional `speichern.php` (PHP ab 7.4) zum Speichern der Preisliste auf dem Webspace.
- **Keine KI und keine Fremddienste** in der App. Alles läuft im Browser. Einziger externer Sprung: Google Lens wird als App geöffnet.
- Design nach zweimalschoen.de: Pflaume `#360125`, Zweimalschön-Farbton `#852767` (aus dem Logo, für Flächen),
  Gold `#fcbf2c`, Navy `#222e59`. Schrift **Fira Sans** (300/400/600, lokal in `fonts/`, OFL-Lizenz).
  Original-Logo `icons/logo.png` (hell) und `icons/logo-hell.png` (für den Dunkelmodus), mit Freigabe von Zweimalschön.
- App-Icon: weißer Oberkörper mit rosa €-Schild auf Pflaume (`icons/app-icon.svg` und PNGs).

**Ablauf beim Start** (`js/app.js`):
1. `index.html` setzt sofort Hell/Dunkel, Kontrast und Schrift aus dem Gerätespeicher (kein Aufblitzen).
2. `app.js` lädt die Preisliste (`ladeOrdner()` in `js/ordner-ansicht.js`) und zeichnet die Startseite.
3. Einführung beim ersten Start, sonst die Tagesbegrüßung. Installationshinweis oben, solange nicht als App installiert.
4. Jede Minute und beim Zurückkehren in die App wird die Preisliste neu geprüft (siehe Abschnitt 6).
5. `#admin` in der Adresse öffnet die Preisliste-Pflege (`js/ordner-admin.js`).

**Schritte** in `js/ordner-ansicht.js`: `teil` → `marke` → `material` → `ergebnis` (Konstante `REIHE`).
Der Zustand liegt in `s` (Kleidungsstück, Marke, Materialien, Neupreis …). Jeder Schritt erzeugt einen Eintrag
im Browser-Verlauf (`history.pushState`), damit Zurück-Wischen in der App bleibt.

---

## 5. Dateien im Überblick

| Datei / Ordner | Inhalt |
| --- | --- |
| `index.html` | Gerüst, Kopf mit Logo und „Einstellungen“ (die „Preisliste“ steht seit 30.11.2026 in den Einstellungen), `noindex` |
| `css/app.css` | Gesamtes Layout, Farben (CSS-Variablen oben), Hell/Dunkel/Kontrast, Animationen |
| `js/app.js` | Start, Kopf, Google Lens je Gerät, minütliches Nachladen, Wechsel zur Pflege (`#admin`), Schalter `NEUE_METHODE_AN` |
| `js/ordner.js` | **Preislogik** (Grundpreis, Marke, Material, Rundung, Neuware, Mindestpreis). Ohne DOM, getestet |
| `js/ordner-ansicht.js` | **Oberfläche der Preisfindung**: Laden der Preisliste mit Rückfall, Schritte, Preisleiste, Rechenweg, Suche-Blatt, KW |
| `js/ordner-admin.js` | **Preisliste pflegen**: Bereiche, Erklärungen, Entwurf, Herunterladen, „Für alle Geräte speichern“, Sicherung wiederherstellen |
| `js/preisliste-pruefung.js` | Prüft eine Preisliste auf Vollständigkeit (gleiche Regeln wie `speichern.php`) |
| `js/nicht-gefunden.js` | „Nicht gefunden“-Liste: Fehlsuchen vormerken und zählen, an `nicht-gefunden.php` senden, ähnliche Schreibweisen zusammenfassen, prüfen ob die Liste einen Begriff jetzt findet |
| `js/suche.js` | Fehlertolerante Suche (Synonyme, Kölner Phonetik, Levenshtein, Komposita), „Zuletzt“/„Häufig“ |
| `js/ansicht.js` | Einstellungen (Darstellung, Vorlesen, Haptik, Animationen, Installieren, Hilfe) |
| `js/saison.js` | Zeitfenster der Saison-Animationen, Ostern/Advent/Fasching automatisch berechnet |
| `js/freude.js` | Begrüßung, „Schöner Fund“, Konfetti, Saison-Animationen |
| `js/einfuehrung.js` | Einführung beim ersten Start |
| `js/installieren.js` | Installationshinweis und Anleitung je Gerät und Browser |
| `js/passend.js` | Verkleinert lange Kachel-Titel statt sie zu trennen |
| `js/dom.js` | Mini-Helfer `h()` zum Erzeugen von Elementen |
| `js/pricing.js`, `js/admin.js`, `js/csv.js`, `js/store.js` | Ausgeblendete „Neue Methode“ (siehe Abschnitt 12). `normalisiere` und `buchstabe` aus `pricing.js` werden noch genutzt |
| `data/preisliste.json` | **Die gültige Preisliste für alle Filialen** |
| `data/filialen.json`, `data/filialen/hildesheim.json` | Daten der ausgeblendeten neuen Methode (Platzhalter) |
| `data/sicherungen/` | Entsteht auf dem Webspace: Sicherung vor jedem Speichern |
| `icons/ordner/` | Bilder der Kleidungsstücke (`<teil-id>.svg`) und Oberkategorien (`ober-<id>.svg`) |
| `icons/arten/`, `icons/schuhe/`, `rock.svg`, `mantel.svg` | Bilder der neuen Methode (teils Vorlage für `icons/ordner`) |
| `sw.js` | Service Worker: Dateiliste, Offline-Cache, **`VERSION`** |
| `manifest.webmanifest` | App-Name „Zweimalschön“, Icons, Farben |
| `speichern.php` | Speichern der Preisliste auf dem Webspace (Passwort, Prüfung, Sicherung, Konfliktschutz) |
| `nicht-gefunden.php` | „Nicht gefunden“-Liste auf dem Webspace (`data/nicht-gefunden.json`): Melden ohne Passwort, Ignorieren und Entfernen mit Admin-Passwort |
| `data/nicht-gefunden.json` | Entsteht auf dem Webspace: Suchbegriffe ohne Treffer aller Geräte. Nicht im Repo (`.gitignore`) |
| `zugang.beispiel.php` | Vorlage für `zugang.php` (Passwort-Hash). **`zugang.php` nie ins Repo** |
| `.htaccess` | Sperrt `zugang*.php`, keine Verzeichnislisten |
| `robots.txt` | Suchmaschinen aussperren |
| `SPEICHERN-EINRICHTEN.md` | Einrichtung von `speichern.php` auf dem Webspace |
| `tests/` | Node-Tests: `ordner.test.js`, `preisliste-pruefung.test.js`, `pricing.test.js`, `nicht-gefunden.test.js`; Layout-Prüfung `layout-alle-geraete.cjs` |
| `werkzeuge/ordner-icons.py` | Erzeugt die Bilder in `icons/ordner/` und prüft, dass keins doppelt ist |
| `vorlagen/` | CSV-Vorlagen der neuen Methode |
| `fonts/` | Fira Sans mit Lizenz |

---

## 6. Laden, Offline-Betrieb und Service Worker

**Preisliste laden** (`ladeOrdner()` in `js/ordner-ansicht.js`):
- Alle Geräte laden `data/preisliste.json` beim Start und danach **jede Minute** (nur wenn die App sichtbar ist)
  und beim Zurückkehren in die App. Mitten in einer Preisermittlung wird nicht getauscht, erst beim nächsten Kleidungsstück.
- Jede geladene Liste wird geprüft. Eine **kaputte oder unvollständige Datei wird nie übernommen**: Die App rechnet mit
  der letzten guten Liste weiter (im Speicher oder in `localStorage` unter `zms:preisliste-gut`) und zeigt ein Warnband.
  Gibt es auf dem Gerät noch keine gute Liste, erscheint eine Fehlermeldung.
- Die App merkt sich die SHA-256-Prüfsumme der Datei (`version`), damit `speichern.php` alte Entwürfe erkennt.

**Service Worker** (`sw.js`):
- Dateien unter `/data/`: **zuerst aus dem Netz**, offline aus dem Cache. JSON wird nur gecacht, wenn es lesbar ist.
- Alle anderen Dateien: zuerst aus dem Cache, im Hintergrund aktualisiert.
- `*.php` wird nie gecacht.
- Dateien der neuen Methode sind beim Installieren optional (fehlen sie auf dem Server, installiert die App trotzdem).

> **Wichtig: Bei jeder Änderung an App-Dateien `VERSION` in `sw.js` um eins hochzählen** (z. B. `v134` → `v135`),
> sonst behalten die Geräte die alte Fassung. Neue Dateien (JS, Bilder) zusätzlich in `DATEIEN` eintragen.
> Änderungen nur an `data/preisliste.json` brauchen keine neue Version.

---

## 7. Preisliste pflegen und auf dem Webspace speichern

**Pflege in der App** (`js/ordner-admin.js`, Einstellungen → „Preisliste“ ganz unten):
- Bereiche: Grundpreise, Marken, Material, Oberkategorien, Regeln, Neuware & Lens, Nicht gefunden. Oben steht die Formel,
  in jedem Bereich „Was du hier änderst“ und „So wirkt es auf den Preis“, dazu ?-Hilfen.
- Eine Zeile antippen zeigt ein **Live-Rechenbeispiel** (immer mit `berechneOrdnerPreis`, also genau wie im Laden).
- Änderungen sind ein **Entwurf auf diesem Gerät** (`zms:ordner-entwurf:<id>`), geänderte Werte zeigen „vorher …“,
  oben steht eine Änderungsliste. Der Entwurf ändert keine Preise im Laden.
- Neue Oberkategorien kann nur ein Entwickler anlegen, weil sie ein Bild brauchen. Name und Zuordnung sind in der App änderbar.

**Übernehmen, zwei Wege:**
1. **Ohne PHP** (z. B. GitHub Pages): „Geänderte Preisliste herunterladen“ und `data/preisliste.json` damit ersetzen.
2. **Mit PHP auf dem Webspace**: Die App fragt `speichern.php?status`. Ist dort ein Passwort eingerichtet, erscheint
   **„Für alle Geräte speichern“**. Dann:
   - Admin-Passwort wird geprüft (Hash in `zugang.php`, falsches Passwort = 2 Sekunden Wartezeit).
   - Die Liste wird gründlich geprüft, bei Fehlern wird nichts gespeichert.
   - **Konfliktschutz**: Der Entwurf kennt die Prüfsumme der Fassung, auf der er beruht (`zms:ordner-entwurf-basis:<id>`).
     Hat seitdem jemand anderes gespeichert (auch per FTP), antwortet der Server mit 409 und speichert nicht.
   - Nur eine Person speichert gleichzeitig (Sperrdatei `data/.speichern.lock`, `flock`).
   - Die bisherige Datei wird nach `data/sicherungen/preisliste-JJJJ-MM-TT-HHMMSS.json` kopiert, dann wird geschrieben.
   - Alle Geräte haben die neuen Preise innerhalb einer Minute.

**„Nicht gefunden“-Liste** (Carsten 29.11.2026, Bereich „🔎 Nicht gefunden“ in der Pflege, `js/nicht-gefunden.js`):
- **Sammeln**: Findet die Suche (Leiste unten) nichts, oder bei den Marken nichts, wird der Begriff erst *vorgemerkt*.
  Gezählt wird er, wenn die Kollegin fertig ist: Suche schließen, ✕, Enter, „Ohne Marke“, ein anderer Schritt oder
  die App geht in den Hintergrund. Halbe Wörter beim Tippen zählen so nicht. Wird „Esprit Bluse“ mit einer Marke
  übernommen, die nicht im Ordner steht, zählt diese Marke ebenfalls. Begriffe unter 3 Zeichen oder nur aus Ziffern
  zählen nicht, höchstens 40 Zeichen. Derselbe Begriff zählt auf einem Gerät höchstens alle 5 Minuten einmal.
- **Datenschutz**: Gespeichert werden nur Begriff, Art (bei Marken gesucht oder allgemeine Suche), Anzahl, erstes und letztes Datum.
  Kein Gerät, keine Person, keine Filiale.
- **Wo**: Ohne PHP (GitHub Pages) nur auf dem Gerät (`zms:nicht-gefunden`). Antwortet `nicht-gefunden.php?status`
  mit JSON, schickt jedes Gerät seine Begriffe dorthin (höchstens 20 je Anfrage, offline wird später nachgeschickt),
  und die Pflege zeigt die Liste aller Geräte und Filialen aus `data/nicht-gefunden.json` (höchstens 1000 Einträge).
- **Ansicht**: Sortierung „Häufigste zuerst“ oder „Neueste zuerst“, Filter „Zeigen ab 2/3/5/10-mal gesucht“.
  Ähnliche Schreibweisen („Nordface“/„Northface“) werden zusammengezählt (`gruppiere()`, Tippfehler-Abstand und Kölner Phonetik).
- **Knöpfe je Begriff**: „Als Marke aufnehmen“ bzw. „Als Kleidungsstück aufnehmen“ öffnet das Formular „Neue Marke“
  bzw. „Neues Kleidungsstück“ mit dem Namen schon eingetragen (Preis trägt die Administration ein). „Anderer Name für …“
  trägt den Begriff bei einer vorhandenen Marke oder einem Kleidungsstück unter `auch` ein (mit Vorschlägen).
  „Ignorieren“ blendet ihn dauerhaft aus, unten „Ignorierte Begriffe zeigen“ und „Wieder anzeigen“.
- **Von selbst aufräumen**: Findet die gültige Preisliste einen Begriff (`wirdGefunden()`, gleiche Schwellen wie die Suche),
  wird er entfernt: auf dem Gerät beim Öffnen des Bereichs, auf dem Webspace direkt nach „Für alle Geräte speichern“
  (mit demselben Admin-Passwort) und beim Öffnen, sobald das Admin-Passwort oben eingetragen ist. Begriffe, die erst der
  Entwurf findet, stehen grün als „im Entwurf schon aufgenommen“ da.
- Ignorieren und Entfernen auf dem Webspace brauchen das Admin-Passwort aus `zugang.php`; Melden nicht
  (die App ist durch das Team-Passwort geschützt).

**Sicherungen**: „Sicherung herunterladen“ (wöchentlich aufs Vereinslaufwerk) und
„Preisliste aus Sicherung wiederherstellen …“ (Datei wählen, Prüfung, Rückfrage mit Unterschieden und Haken
„Ich habe verstanden“). Wiederherstellen erzeugt nur einen Entwurf, danach speichern wie oben.

Einrichtung im Detail: [`SPEICHERN-EINRICHTEN.md`](SPEICHERN-EINRICHTEN.md). Den Umzug auf den Webspace von
Zweimalschön beschreibt die PDF-Anleitung „Der Preisfinder zieht um“ (liegt beim Projekt, nicht im Repo).

---

## 8. Sicherheit und Zugriff

- **Zwei getrennte Passwörter**:
  - **Team-Passwort**: Verzeichnisschutz des Webspace (HTTP Basic Auth) für die ganze App. Außenstehende kommen nicht hinein.
  - **Admin-Passwort**: nur für „Für alle Geräte speichern“ (`zugang.php`). Preise ändert nur die Administration.
- **`zugang.php` gehört nie ins Repository** (steht in `.gitignore`, ist per `.htaccess` gesperrt).
- Der Verzeichnisschutz des Anbieters darf die vorhandenen Zeilen in `.htaccess` nicht überschreiben, sondern ergänzt sie.
- Das Manifest wird mit `crossorigin="use-credentials"` geladen, damit Android die App auch hinter Basic Auth installiert.
- **Suchmaschinen**: `robots.txt` (`Disallow: /`) und `<meta name="robots" content="noindex, nofollow">`.
- Nur über **HTTPS** betreiben (Passwörter, und ohne HTTPS gibt es kein `crypto.subtle` für die Prüfsumme).
- Das öffentliche GitHub-Repo ist nur für die Testphase gedacht und erledigt sich mit dem Umzug.

---

## 9. Darstellung auf allen Geräten

- Die App muss auf **iPhones (SE bis Pro Max)**, **Android-Handys** (viele Nutzende haben Android), **iPads/Tablets**
  und **Desktop** gut aussehen, jeweils hoch und quer, mit Schrift normal, groß und sehr groß.
- **Tablets und iPads bekommen die Handy-Darstellung.** Die Desktop-Ansicht (Schritte als Seitenleiste, Preis rechts)
  gibt es nur für Geräte mit Maus: `@media (hover: hover) and (pointer: fine) and (min-width: 768px) …` in `css/app.css`.
- **Als App auf dem Home-Bildschirm** (Carsten 30.11.2026): Der weiße Kopf reicht bis hinter die Statusleiste
  (`padding-top` mit `env(safe-area-inset-top)`, als App 24 px mehr), weil iOS den obersten Streifen weich ausblendet.
  Die Statusleistenfarbe (`theme-color`) ist die Kopffarbe `--flaeche`. Auf einem echten iPhone prüfen.
- Kachel-Spalten richten sich nach dem verfügbaren Platz per **Container-Abfrage** (`.ordner-teile`), nie nach der Gerätebreite.
- **Kategorie-Knöpfe**: so kompakt wie möglich, große Bilder, gut lesbare Schrift, damit man wenig scrollt.
- **Keine Silbentrennung mit Bindestrich** in Knöpfen. Passt ein Wort nicht, verkleinert `js/passend.js` nur diesen Titel.
- Kategorie-Bilder in der Markenfamilie: Beere, Gold, Navy. Vintage-Bilder sepiafarben mit Uhr.

**Layout-Prüfung** vor jeder Layout-Änderung (`tests/layout-alle-geraete.cjs`, braucht Playwright und einen lokalen Server):

```bash
npm start                                   # http://localhost:8080
node tests/layout-alle-geraete.cjs           # 21 Breiten hoch, 3 Schriftgrößen
QUER=1 node tests/layout-alle-geraete.cjs    # Querformat
```

Ergebnis muss **„Probleme: 0“** sein (kein Text ragt aus einer Kachel, kein waagrechtes Scrollen).

---

## 10. Einstellungen und Gerätespeicher

Alle Einstellungen gelten **pro Gerät** und werden sofort gespeichert (`localStorage`).

| Schlüssel | Inhalt |
| --- | --- |
| `zms:ansicht` | Einstellungen: `modus`, `schrift`, `kontrast`, `vorlesen`, `ruhig` (weniger Bewegung), `haptik`, `freude`, `oberkategorien`, `haeufig`, `saison` (je Animation `aus` oder eigener Zeitraum) |
| `zms:preisliste-gut` | Letzte geprüfte Preisliste mit Zeit und Prüfsumme (Rückfall bei kaputter Datei) |
| `zms:ordner-entwurf:<id>`, `zms:ordner-entwurf-basis:<id>` | Entwurf der Preisliste-Pflege und die Fassung, auf der er beruht |
| `zms:nutzung` | Was zuletzt gewählt wurde („Zuletzt“, „Häufig“) |
| `zms:nicht-gefunden` | Suchbegriffe ohne Treffer auf diesem Gerät (`eintraege`, `ignoriert`, `ungesendet` = noch nicht an den Webspace geschickt) |
| `zms:einfuehrung` (+ Cookie `zms_einfuehrung`) | Einführung gesehen |
| `zms:install-hinweis` (+ Cookie `zms_install`), `zms:installierbar` | Installationshinweis weggeklickt |
| `zms:gruss-tag` | Tag der letzten Begrüßung |
| `zms:methode`, `zms:filiale`, `zms:entwurf:<id>`, `zms:daten:*` | Nur neue Methode |

**Saison-Animationen** (`js/saison.js`, `js/freude.js`): Silvester, Neujahr (1.–6. 1.), Weihnachtszeit (1. Advent bis 6. 1.),
Ostern (Palmsonntag bis Ostermontag), Fasching (Weiberfastnacht bis Aschermittwoch), Valentinstag, Halloween (24.–31. 10.),
Herbst, Winter, Frühling, Sommer, Spätsommer. Reihenfolge in `ZEITEN` = Vorrang; in den Einstellungen steht die Liste
im Jahreslauf (`imJahreslauf()`). Neujahr zeigt Feuerwerk, Glücksbringer (Kleeblatt, Marienkäfer, Glücksschwein) und
vier Neujahrswünsche im Wechsel. Jede Animation lässt sich in den Einstellungen abschalten, mit eigenem Zeitraum versehen
und als Vorschau ansehen; die Vorschau läuft in einem eigenen durchsichtigen Dialog über den Einstellungen, die offen bleiben. „Weniger Bewegung“ (und die Systemeinstellung) schaltet
Animationen und Konfetti ab.

**Haptik**: Android per `navigator.vibrate`, iPhone ab iOS 18 über einen Schalter-Trick. Standard an, abschaltbar.

---

## 11. Bewusste Entscheidungen (bitte nicht rückgängig machen)

Diese Punkte wurden mit Carsten ausdrücklich so entschieden. Wer sie ändern will, sollte vorher mit der
Zweimalschön-Administration sprechen.

- **Keine Spracheingabe.** Wurde am 29.11.2026 komplett entfernt: Safari auf dem iPhone erlaubt je Seitenaufruf nur
  einen funktionierenden Versuch mit `SpeechRecognition` (WebKit-Fehler). Nicht wieder einbauen.
- **Kein automatischer Google-Lens-Abruf über Drittanbieter** (z. B. SerpApi) und keine KI in der App.
  Den Neupreis tippt man selbst ab. Es gibt keine offizielle Lens-Schnittstelle.
- **Keine Silbentrennung mit Bindestrich** in Knöpfen und Kacheln.
- **Kein Zustand** und kein „Preis anpassen“: Der berechnete Preis gilt, Spannen entscheidet man im Laden.
- **Keine Schuh- und Taschenliste.**
- **Eine Preisliste für alle Filialen**, keine Listen je Ort. Kein Bezug mehr auf eine einzelne Filiale (z. B. Hildesheim) in Texten.
- **Tablets im Handy-Layout**, Desktop-Ansicht nur mit Maus.
- **Markenfarben** wie zweimalschoen.de (Pflaume, `#852767` für Flächen, Gold, Navy), Schrift Fira Sans.
- **Wortwahl**: „Kategorie“ statt „Teil“, „Kleidungsstück“, „Nächstes Kleidungsstück“, Knopf „Suche mit Google Lens“.
  Alle Texte **im Du**. Begrüßungen und Fund-Nachrichten sind nur Wertschätzung für die Kolleginnen und Kollegen,
  ohne Behauptungen über Spenden, Erlöse oder den Laden.
- Blazer (Jersey, Strick) mit vollem Markenaufschlag, „ab“-Preise unter 10 € mit halbem, Mindestpreis 0,50 € bei Neuware/Lens.
- „Häufige Kleidungsstücke“ sind standardmäßig aus.
- **Material erst ankreuzen, Schieberegler bleibt** (Carsten 30.11.2026, Variante C): Die Prozentwerte werden oft
  selbst eingestellt und sind nicht immer 100 %, deshalb gibt es weiter den Regler neben den Prozent-Knöpfen.

---

## 12. Die ausgeblendete „Neue Methode“

Früher gab es parallel eine „Neue Methode“ (Grundpreis × Prozent-Aufschläge nach Preisstufen und Material × Zustand,
Platzhalterpreise, Daten je Filiale in `data/filialen/`). Sie ist seit dem 28.11.2026 **ausgeblendet, aber nicht gelöscht**,
weil sie später vielleicht wieder gebraucht wird. Es gibt keinen Umschalter mehr.

- Schalter: `NEUE_METHODE_AN = false` in `js/app.js`. Ohne ihn lädt die App `data/filialen*` gar nicht.
- Zugehörige Dateien: `js/pricing.js`, `js/admin.js`, `js/csv.js`, `js/store.js`, `data/filialen*`, `vorlagen/`,
  `icons/arten/`, `icons/schuhe/`, `tests/pricing.test.js`.
- Bitte nicht löschen und nicht umbauen, solange das nicht ausdrücklich gewünscht ist.

---

## 13. Weiterentwickeln: Anleitung

### Lokal starten und testen

```bash
npm start   # python3 -m http.server 8080 → http://localhost:8080
npm test    # node --test tests/*.test.js (Node 20+), prüft Preislogik und Preisliste
```

Für Browser-Tests: In Testskripten vorher `localStorage` `zms:einfuehrung` = `1` und `zms:gruss-tag` = heutiges Datum
(`YYYY-MM-DD`) setzen, sonst liegen Einführung und Begrüßung über der Seite. Den Service Worker im Test blockieren
(`serviceWorkers: 'block'`), sonst sieht man alte Dateien.

### Checkliste für jede Änderung

1. Preisberechnung nur in `js/ordner.js` ändern und Tests in `tests/ordner.test.js` ergänzen. `npm test` muss grün sein.
2. Bei Layout-Änderungen die Layout-Prüfung laufen lassen (hoch und quer, „Probleme: 0“) und auf iPhone SE, großem iPhone,
   Android, iPad hoch/quer und Desktop ansehen, auch im Dunkelmodus.
3. **`VERSION` in `sw.js` hochzählen**, neue Dateien in `DATEIEN` eintragen.
4. Format der Preisliste geändert? `js/preisliste-pruefung.js` **und** `pruefePreisliste()` in `speichern.php` anpassen.
5. Texte im Du, ohne Bindestrich-Trennung, Wortwahl wie in Abschnitt 11.
6. **Diese README im selben Commit aktualisieren** (Pflicht, siehe Grundregel oben): Funktionen, Dateien, Regeln,
   Entscheidungen, offene Punkte und den Stand (Datum, `VERSION`). Ohne README-Aktualisierung ist eine Änderung nicht fertig.

### Typische Aufgaben

**Preise oder Marken ändern**: in der App über Einstellungen → „Preisliste“ (siehe Abschnitt 7) oder direkt `data/preisliste.json` bearbeiten
und mit `npm test` prüfen. Keine neue Service-Worker-Version nötig.

#### Neues Kleidungsstück oder neue Oberkategorie
1. Eintrag in `teile` (eindeutige `id`, `name`, `bereich`, `von`, optional `bis`, `ab`, `halbeMarke`) und in den passenden `oberkategorien`.
2. Bild: `python3 werkzeuge/ordner-icons.py` erzeugt `icons/ordner/<id>.svg` (das Skript ergänzen, falls es das Motiv noch nicht kennt).
   Das Skript prüft, dass kein Bild doppelt vorkommt. Oberkategorien brauchen `icons/ordner/ober-<id>.svg`.
3. Neue Bilder in `DATEIEN` in `sw.js` eintragen, `VERSION` hochzählen.

**Neues Material**: Eintrag in `materialien` (`id`, `name`, `aufschlag` in Euro bei 100 %).

**Neue Saison-Animation**: Eintrag in `ZEITEN` (`js/saison.js`, Reihenfolge = Vorrang), Bild und Bewegung in `js/freude.js`
(`SAISON`, `BEWEGUNG`, `KLASSE`), CSS in `css/app.css`. „Weniger Bewegung“ muss sie abschalten.

**Suche verbessern**: Synonyme in `SYNONYME`, Wortköpfe für zusammengesetzte Wörter in `KOEPFE` (beides `js/suche.js`).
Nicht gefundene Wörter aus Praxistests dort ergänzen.

**Neue Einstellung**: Standardwert in `STANDARD` (`js/ansicht.js`), Bereich in den Einstellungen ergänzen.

### Hinweise für KI-Assistenten

- **Pflicht: Aktualisiere diese README bei jeder Änderung automatisch mit, ohne dass jemand darum bitten muss.**
- Lies zuerst diese README, dann `js/ordner.js`, `js/ordner-ansicht.js` und `data/preisliste.json`.
- Die Codekommentare nennen oft, wer was wann entschieden hat („Carsten 29.11.2026: …“). Diese Entscheidungen gelten.
- Kein Build-Schritt, keine Bibliotheken einführen, keine Frameworks. Kein Tracking, keine externen Dienste, keine KI im Browser.
- Abschnitt 11 ist verbindlich. Im Zweifel fragen statt umbauen.
- Die neue Methode (Abschnitt 12) nicht anfassen, außer es ist ausdrücklich gewünscht.

---

## 14. Offene Punkte

- **Umzug auf den Webspace von Zweimalschön** mit Team- und Admin-Passwort, wöchentlicher Sicherung und Speichern direkt in der App
  (Anleitung als PDF vorhanden). Bis dahin liegt die App im GitHub-Repo; GitHub Pages ist noch nicht eingeschaltet.
- **Test auf echten Geräten** (iPhone und Android, auch hinter Basic Auth) und ein kleiner Praxistest in einer Filiale.
- Auf dem Webspace sinnvoll: Sperre nach mehreren falschen Passwörtern, HTTPS-Umleitung und HSTS, Netz-Timeout im Service Worker.
- Einige App-Texte in der Preisliste-Pflege nennen noch GitHub bzw. Claude als Weg; nach dem Umzug anpassen.
- „Nicht gefunden“-Liste auf dem Webspace testen: `data/` muss für PHP beschreibbar sein (wie bei `speichern.php`).
- Annahmen aus der Ordner-Übernahme, die eine Filiale bestätigen sollte: Columbia (5 €), „Wolfskin“ mit A und
  „Jack Wolfskin“ mit 18 €, „Kleid (Strick/Jersey)“ als Strick.
