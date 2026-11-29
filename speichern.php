<?php
// Preisliste direkt auf dem Webspace speichern (für „Für alle Geräte speichern“ in der Preisliste).
//
// GET  speichern.php?status  → { aktiv: true|false, version }   (version = Prüfsumme der aktuellen Datei)
// POST speichern.php          ← { passwort, version, preisliste } → { ok: true, version, sicherung }
//
// Einrichtung: siehe SPEICHERN-EINRICHTEN.md. Ohne zugang.php (Passwort) ist Speichern ausgeschaltet.
// Vor jedem Speichern wird die bisherige Datei nach data/sicherungen/ kopiert.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$DATEI = __DIR__ . '/data/preisliste.json';
$SICHERUNGEN = __DIR__ . '/data/sicherungen';
$ZUGANG = __DIR__ . '/zugang.php';

function antwort(int $code, array $daten): void
{
    http_response_code($code);
    echo json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Prüft, ob sich mit der Preisliste rechnen lässt. Dieselben Regeln wie js/preisliste-pruefung.js
// (bei Änderungen beide anpassen). Liefert die ersten Probleme als Text, leer = in Ordnung.
function pruefePreisliste($x, int $max = 8): array
{
    $p = [];
    $melde = function (string $t) use (&$p, $max) { if (count($p) < $max) $p[] = $t; };
    $text = fn($v) => is_string($v) && trim($v) !== '';
    $zahl = fn($v) => (is_int($v) || is_float($v)) && is_finite((float)$v);
    $liste = fn($v) => is_array($v) && array_is_list_kompatibel($v);
    if (!is_array($x) || $liste($x) && count($x) > 0) return ['Die Datei ist keine Preisliste.'];

    if (!isset($x['teile']) || !$liste($x['teile']) || count($x['teile']) === 0) {
        $melde('Es fehlen die Kleidungsstücke mit ihren Grundpreisen.');
    } else {
        $ids = [];
        foreach ($x['teile'] as $i => $t) {
            $wer = is_array($t) && $text($t['name'] ?? null) ? '„' . $t['name'] . '“' : 'Kleidungsstück Nr. ' . ($i + 1);
            if (!is_array($t)) { $melde("$wer ist leer."); continue; }
            if (!$text($t['id'] ?? null)) $melde("$wer hat keine Kennung (id).");
            elseif (isset($ids[$t['id']])) $melde("$wer: Die Kennung „{$t['id']}“ gibt es doppelt.");
            else $ids[$t['id']] = true;
            if (!$text($t['name'] ?? null)) $melde("$wer hat keinen Namen.");
            $von = $t['von'] ?? null;
            if (!$zahl($von) || $von < 0) $melde("$wer hat keinen gültigen Grundpreis.");
            $bis = $t['bis'] ?? null;
            if ($bis !== null && (!$zahl($bis) || ($zahl($von) && $bis < $von))) $melde("$wer: Der „bis“-Preis muss eine Zahl und mindestens so hoch wie der Grundpreis sein.");
            if (!$text($t['bereich'] ?? null)) $melde("$wer hat keinen Bereich (Kategorie A–Z, Vintage oder Textil).");
            $auch = $t['auch'] ?? null;
            if ($auch !== null && !($liste($auch) && count(array_filter($auch, 'is_string')) === count($auch))) $melde("$wer: Die anderen Namen sind ungültig.");
        }
    }

    if (!isset($x['marken']) || !$liste($x['marken'])) {
        $melde('Es fehlt die Markenliste.');
    } else {
        foreach ($x['marken'] as $i => $m) {
            $wer = is_array($m) && $text($m['name'] ?? null) ? 'Marke „' . $m['name'] . '“' : 'Marke Nr. ' . ($i + 1);
            if (!is_array($m)) { $melde("$wer ist leer."); continue; }
            if (!$text($m['id'] ?? null)) $melde("$wer hat keine Kennung (id).");
            if (!$text($m['name'] ?? null)) $melde("$wer hat keinen Namen.");
            $a = $m['aufschlag'] ?? null;
            if ($a !== null) {
                if (!is_array($a) || !$zahl($a['von'] ?? null) || $a['von'] < 0) $melde("$wer hat keinen gültigen Aufschlag.");
                elseif (($a['bis'] ?? null) !== null && (!$zahl($a['bis']) || $a['bis'] < $a['von'])) $melde("$wer: Der „bis“-Aufschlag muss mindestens so hoch wie der Aufschlag sein.");
            }
            $auch = $m['auch'] ?? null;
            if ($auch !== null && !($liste($auch) && count(array_filter($auch, 'is_string')) === count($auch))) $melde("$wer: Die Zweitnamen sind ungültig.");
        }
    }

    if (!isset($x['materialien']) || !$liste($x['materialien'])) {
        $melde('Es fehlt die Liste der Materialien.');
    } else {
        foreach ($x['materialien'] as $i => $m) {
            $wer = is_array($m) && $text($m['name'] ?? null) ? 'Material „' . $m['name'] . '“' : 'Material Nr. ' . ($i + 1);
            if (!is_array($m) || !$text($m['id'] ?? null) || !$text($m['name'] ?? null)) $melde("$wer ist unvollständig.");
            elseif (!$zahl($m['aufschlag'] ?? null) || $m['aufschlag'] < 0) $melde("$wer hat keinen gültigen Aufschlag.");
        }
    }

    $r = $x['regeln'] ?? null;
    if (!is_array($r) || ($liste($r) && count($r) > 0)) {
        $melde('Es fehlen die Regeln (halbe Marke, Runden).');
    } else {
        $v = $r['vollerMarkenaufschlagAb'] ?? null;
        if (!$zahl($v) || $v < 0) $melde('Regeln: „Volle Marke ab Grundpreis“ fehlt oder ist keine Zahl.');
        $v = $r['halberFaktor'] ?? null;
        if (!$zahl($v) || $v < 0 || $v > 1) $melde('Regeln: Der Anteil für die halbe Marke muss zwischen 0 und 100 % liegen.');
        $v = $r['rundung'] ?? null;
        if ($v !== null && (!$zahl($v) || $v <= 0 || $v > 10)) $melde('Regeln: „Runden auf“ muss größer als 0 € und höchstens 10 € sein.');
        $v = $r['neuwareAnteil'] ?? null;
        if ($v !== null && (!$zahl($v) || $v <= 0 || $v > 100)) $melde('Regeln: Der Anteil vom Neupreis muss zwischen 0 und 100 % liegen.');
    }

    $b = $x['bereiche'] ?? null;
    $bereicheOk = $liste($b);
    if ($bereicheOk) foreach ($b as $e) if (!is_array($e) || !$text($e['id'] ?? null) || !$text($e['name'] ?? null)) $bereicheOk = false;
    if (!$bereicheOk) $melde('Es fehlen die Bereiche (Kategorie A–Z, Vintage, Textil).');

    $o = $x['oberkategorien'] ?? null;
    if ($o !== null) {
        if (!$liste($o)) $melde('Die Oberkategorien sind ungültig.');
        else foreach ($o as $i => $k) {
            if (!is_array($k) || !$text($k['id'] ?? null) || !$text($k['name'] ?? null) || !isset($k['teile']) || !$liste($k['teile'])) {
                $melde('Oberkategorie ' . (is_array($k) && $text($k['name'] ?? null) ? '„' . $k['name'] . '“' : 'Nr. ' . ($i + 1)) . ' ist unvollständig.');
            }
        }
    }
    return $p;
}

// array_is_list gibt es erst ab PHP 8.1. Ein leeres Array zählt als Liste.
function array_is_list_kompatibel(array $a): bool
{
    $i = 0;
    foreach ($a as $k => $_) { if ($k !== $i++) return false; }
    return true;
}

$PASSWORT_HASH = null;
if (is_file($ZUGANG)) {
    require $ZUGANG; // setzt $PASSWORT_HASH
}
$aktiv = is_string($PASSWORT_HASH) && $PASSWORT_HASH !== '';
$version = is_file($DATEI) ? hash_file('sha256', $DATEI) : '';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    antwort(200, ['aktiv' => $aktiv, 'version' => $version]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    antwort(405, ['fehler' => 'Nur Speichern ist erlaubt.']);
}
if (!$aktiv) {
    antwort(503, ['fehler' => 'Speichern ist auf diesem Webspace noch nicht eingerichtet.']);
}

$roh = file_get_contents('php://input', false, null, 0, 5000000);
$anfrage = json_decode($roh === false ? '' : $roh, true);
if (!is_array($anfrage)) {
    antwort(400, ['fehler' => 'Die Anfrage war unvollständig.']);
}

if (!password_verify((string)($anfrage['passwort'] ?? ''), $PASSWORT_HASH)) {
    sleep(2); // bremst Rateversuche
    antwort(401, ['fehler' => 'Das Passwort stimmt nicht.']);
}

$liste = $anfrage['preisliste'] ?? null;
$probleme = pruefePreisliste($liste, 3);
if ($probleme) {
    antwort(400, ['fehler' => 'Das ist keine vollständige Preisliste, es wurde nichts gespeichert. ' . implode(' ', $probleme)]);
}

// Ab hier nur eine Speicherung zur selben Zeit: Prüfen der Fassung, Sichern und Schreiben passieren
// unter einer gemeinsamen Sperre, damit sich zwei gleichzeitige Speicherungen nicht überschreiben.
$sperre = fopen(__DIR__ . '/data/.speichern.lock', 'c');
if ($sperre === false || !flock($sperre, LOCK_EX)) {
    antwort(503, ['fehler' => 'Gerade speichert jemand anderes. Bitte gleich noch einmal versuchen.']);
}
clearstatcache();
$version = is_file($DATEI) ? hash_file('sha256', $DATEI) : '';
if (!is_string($anfrage['version'] ?? null) || $anfrage['version'] !== $version) {
    antwort(409, ['fehler' => 'Inzwischen hat jemand anderes die Preisliste geändert. Dein Entwurf beruht auf einer älteren Fassung und würde diese Änderungen überschreiben. Bitte „Geänderte Preisliste herunterladen“ tippen, dann „Änderungen verwerfen“ und die Änderungen in der neuen Liste noch einmal machen.']);
}

// 1. Sicherung der bisherigen Liste
if (!is_dir($SICHERUNGEN) && !mkdir($SICHERUNGEN, 0755, true)) {
    antwort(500, ['fehler' => 'Der Ordner für Sicherungen fehlt. Es wurde nichts gespeichert.']);
}
date_default_timezone_set('Europe/Berlin');
$sicherung = 'preisliste-' . date('Y-m-d-His') . '.json';
for ($n = 2; is_file($SICHERUNGEN . '/' . $sicherung); $n++) {
    $sicherung = 'preisliste-' . date('Y-m-d-His') . "-$n.json";
}
if (is_file($DATEI) && !copy($DATEI, $SICHERUNGEN . '/' . $sicherung)) {
    antwort(500, ['fehler' => 'Die Sicherung konnte nicht angelegt werden. Es wurde nichts gespeichert.']);
}

// 2. Neue Liste schreiben (erst in eine Hilfsdatei, dann austauschen, damit nie eine halbe Datei entsteht)
$json = json_encode($liste, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
$hilfsdatei = $DATEI . '.neu';
if ($json === false || file_put_contents($hilfsdatei, $json . "\n", LOCK_EX) === false || !rename($hilfsdatei, $DATEI)) {
    @unlink($hilfsdatei);
    antwort(500, ['fehler' => 'Die Preisliste konnte nicht geschrieben werden. Die bisherige Liste ist unverändert.']);
}

antwort(200, ['ok' => true, 'version' => hash_file('sha256', $DATEI), 'sicherung' => $sicherung]);
