<?php
// Liste „Nicht gefunden“ auf dem Webspace (Carsten 29.11.2026): Suchbegriffe, zu denen die App nichts gefunden hat,
// von allen Geräten und Filialen zusammen. Die Administration sieht sie in der Preisliste-Pflege.
// Gespeichert werden nur Begriff, Anzahl und Datum. Nicht, wer gesucht hat, und nicht das Gerät.
//
// GET  nicht-gefunden.php?status → { aktiv: true, schutz: true|false }   (schutz = Admin-Passwort eingerichtet)
// GET  nicht-gefunden.php?liste  → { eintraege: { schluessel: { text, art, anzahl, zuerst, zuletzt } }, ignoriert: [schluessel] }
// POST { aktion: 'melden', begriffe: [{ schluessel, text, art }] }                     (ohne Admin-Passwort)
// POST { aktion: 'ignorieren' | 'zurueck' | 'entfernen', schluessel: [...], passwort }  (mit Admin-Passwort aus zugang.php)
//
// Die App selbst ist durch das Team-Passwort (Verzeichnisschutz) geschützt, Außenstehende kommen nicht heran.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$DATEI = __DIR__ . '/data/nicht-gefunden.json';
$ZUGANG = __DIR__ . '/zugang.php';
const MAX_EINTRAEGE = 1000;
const MAX_LAENGE = 40;

function antwort(int $code, array $daten): void
{
    http_response_code($code);
    echo json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Schlüssel, wie die App ihn bildet: Kleinbuchstaben, Ziffern und einzelne Leerzeichen. */
function gueltigerSchluessel($k): bool
{
    return is_string($k) && strlen($k) >= 2 && strlen($k) <= MAX_LAENGE && preg_match('/^[a-z0-9]+( [a-z0-9]+)*$/', $k) === 1;
}

function lies(string $datei): array
{
    $x = is_file($datei) ? json_decode((string)file_get_contents($datei), true) : null;
    if (!is_array($x)) $x = [];
    $e = isset($x['eintraege']) && is_array($x['eintraege']) ? $x['eintraege'] : [];
    $i = isset($x['ignoriert']) && is_array($x['ignoriert']) ? array_values(array_filter($x['ignoriert'], 'is_string')) : [];
    return ['eintraege' => $e, 'ignoriert' => $i];
}

$PASSWORT_HASH = null;
if (is_file($ZUGANG)) {
    require $ZUGANG; // setzt $PASSWORT_HASH
}
$schutz = is_string($PASSWORT_HASH) && $PASSWORT_HASH !== '';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['liste'])) {
        $x = lies($DATEI);
        antwort(200, ['eintraege' => (object)$x['eintraege'], 'ignoriert' => $x['ignoriert']]);
    }
    antwort(200, ['aktiv' => true, 'schutz' => $schutz]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    antwort(405, ['fehler' => 'Diese Anfrage ist nicht erlaubt.']);
}

$roh = file_get_contents('php://input', false, null, 0, 20000);
$anfrage = json_decode($roh === false ? '' : $roh, true);
if (!is_array($anfrage)) {
    antwort(400, ['fehler' => 'Die Anfrage war unvollständig.']);
}
$aktion = $anfrage['aktion'] ?? '';
if (!in_array($aktion, ['melden', 'ignorieren', 'zurueck', 'entfernen'], true)) {
    antwort(400, ['fehler' => 'Unbekannte Aktion.']);
}
if ($aktion !== 'melden') {
    if (!$schutz) {
        antwort(503, ['fehler' => 'Auf diesem Webspace ist noch kein Admin-Passwort eingerichtet (zugang.php).']);
    }
    if (!password_verify((string)($anfrage['passwort'] ?? ''), $PASSWORT_HASH)) {
        sleep(2); // bremst Rateversuche
        antwort(401, ['fehler' => 'Das Passwort stimmt nicht.']);
    }
}

// Nur eine Änderung zur selben Zeit.
if (!is_dir(__DIR__ . '/data')) {
    antwort(500, ['fehler' => 'Der Ordner data fehlt.']);
}
$sperre = fopen(__DIR__ . '/data/.nicht-gefunden.lock', 'c');
if ($sperre === false || !flock($sperre, LOCK_EX)) {
    antwort(503, ['fehler' => 'Gerade ändert jemand anderes die Liste. Bitte gleich noch einmal versuchen.']);
}
$x = lies($DATEI);
date_default_timezone_set('Europe/Berlin');
$jetzt = gmdate('Y-m-d\TH:i:s\Z');

if ($aktion === 'melden') {
    $begriffe = $anfrage['begriffe'] ?? null;
    if (!is_array($begriffe) || count($begriffe) > 20) {
        antwort(400, ['fehler' => 'Höchstens 20 Begriffe auf einmal.']);
    }
    foreach ($begriffe as $b) {
        if (!is_array($b) || !gueltigerSchluessel($b['schluessel'] ?? null)) continue;
        $k = $b['schluessel'];
        $text = is_string($b['text'] ?? null) ? trim(mb_substr(strip_tags($b['text']), 0, MAX_LAENGE)) : $k;
        if ($text === '') $text = $k;
        $art = ($b['art'] ?? '') === 'marke' ? 'marke' : 'unbekannt';
        $e = $x['eintraege'][$k] ?? ['text' => $text, 'art' => $art, 'anzahl' => 0, 'zuerst' => $jetzt, 'zuletzt' => $jetzt];
        $e['anzahl'] = (int)($e['anzahl'] ?? 0) + 1;
        $e['zuletzt'] = $jetzt;
        if ($art === 'marke') $e['art'] = 'marke';
        $x['eintraege'][$k] = $e;
    }
    // Zu viele Einträge: die seltensten und ältesten fallen weg.
    if (count($x['eintraege']) > MAX_EINTRAEGE) {
        uasort($x['eintraege'], fn($a, $b) => ($b['anzahl'] <=> $a['anzahl']) ?: strcmp((string)$b['zuletzt'], (string)$a['zuletzt']));
        $x['eintraege'] = array_slice($x['eintraege'], 0, MAX_EINTRAEGE, true);
    }
} else {
    $liste = $anfrage['schluessel'] ?? null;
    if (!is_array($liste) || count($liste) > 500) {
        antwort(400, ['fehler' => 'Die Anfrage war unvollständig.']);
    }
    $liste = array_values(array_filter($liste, 'gueltigerSchluessel'));
    if ($aktion === 'ignorieren') {
        $x['ignoriert'] = array_values(array_unique(array_merge($x['ignoriert'], $liste)));
    } elseif ($aktion === 'zurueck') {
        $x['ignoriert'] = array_values(array_diff($x['ignoriert'], $liste));
    } else {
        foreach ($liste as $k) unset($x['eintraege'][$k]);
        $x['ignoriert'] = array_values(array_diff($x['ignoriert'], $liste));
    }
}

$json = json_encode(['eintraege' => (object)$x['eintraege'], 'ignoriert' => $x['ignoriert']], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$hilfsdatei = $DATEI . '.neu';
if ($json === false || file_put_contents($hilfsdatei, $json . "\n", LOCK_EX) === false || !rename($hilfsdatei, $DATEI)) {
    @unlink($hilfsdatei);
    antwort(500, ['fehler' => 'Die Liste konnte nicht gespeichert werden.']);
}
antwort(200, ['ok' => true]);
