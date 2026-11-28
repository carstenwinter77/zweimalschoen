# Zentrale Preisliste einrichten (Supabase)

Damit alle Geräte automatisch dieselben Preise haben, liegt die Preisliste in einer kostenlosen Datenbank bei Supabase. Einmalig etwa 10 Minuten.

1. Auf https://supabase.com ein kostenloses Konto anlegen (z. B. mit dem GitHub-Konto).
2. „New project“: Name `zweimalschoen`, Region **Central EU (Frankfurt)**, ein Datenbank-Passwort vergeben und sicher aufbewahren.
3. Links „SQL Editor“ öffnen, den Inhalt von `datenbank/einrichten.sql` einfügen.
   In der letzten Zeile `HIER-EIGENEN-SCHLUESSEL-EINTRAGEN` durch einen eigenen Schreibschlüssel ersetzen (z. B. drei zufällige Wörter). Dann „Run“.
4. Unter „Project Settings → API“ (oder „Connect“) zwei Werte kopieren:
   - die **Project URL** (`https://….supabase.co`)
   - den **publishable** bzw. **anon public** Key. Dieser Schlüssel ist öffentlich und darf in der App stehen.
   Den **secret** bzw. **service_role** Key niemals weitergeben.
5. Beide Werte in `data/zentral.json` bei `url` und `schluessel` eintragen.

## Im Alltag

- Ansehen geht auf jedem Gerät ohne Anmeldung.
- Ändern: Zahnrad öffnen, einmal pro Gerät den Schreibschlüssel eingeben. Danach gilt jede Änderung sofort für alle Geräte.
- Andere Geräte holen neue Preise beim Öffnen der App, beim Zurückkehren in die App und jede Minute. Mitten in einer Preisermittlung wird nicht getauscht, erst beim nächsten Teil.
- Ohne Internet arbeitet die App mit dem letzten Stand weiter. Offline gemachte Änderungen werden nachgereicht.
- Gleichzeitige Änderungen auf zwei Geräten: Die zuletzt gespeicherte gilt.
- Schreibschlüssel ändern: in Supabase in der Tabelle `schreibschluessel` den Eintrag ändern. Geräte mit dem alten Schlüssel müssen ihn dann neu eingeben.
- Kostenlose Supabase-Projekte werden nach einer Woche ohne Zugriff pausiert. Bei täglicher Nutzung im Laden passiert das nicht. Falls doch: in Supabase auf „Restore“ klicken.
