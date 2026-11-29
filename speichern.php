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

if (($anfrage['version'] ?? '') !== $version) {
    antwort(409, ['fehler' => 'Inzwischen hat jemand anderes die Preisliste gespeichert. Bitte „Geänderte Preisliste herunterladen“ tippen, die Seite neu laden und die Änderungen noch einmal machen.']);
}

$liste = $anfrage['preisliste'] ?? null;
$vollstaendig = is_array($liste)
    && isset($liste['teile'], $liste['marken'], $liste['materialien'], $liste['regeln'], $liste['bereiche'])
    && is_array($liste['teile']) && count($liste['teile']) > 0
    && is_array($liste['marken']) && is_array($liste['materialien']) && is_array($liste['regeln']);
if (!$vollstaendig) {
    antwort(400, ['fehler' => 'Das ist keine vollständige Preisliste. Es wurde nichts gespeichert.']);
}

// 1. Sicherung der bisherigen Liste
if (!is_dir($SICHERUNGEN) && !mkdir($SICHERUNGEN, 0755, true)) {
    antwort(500, ['fehler' => 'Der Ordner für Sicherungen fehlt. Es wurde nichts gespeichert.']);
}
date_default_timezone_set('Europe/Berlin');
$sicherung = 'preisliste-' . date('Y-m-d-His') . '.json';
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
