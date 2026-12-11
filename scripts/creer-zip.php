<?php
// Usage : php scripts/creer-zip.php <dossier-source> <fichier.zip>
// Crée un ZIP du contenu du dossier (fichiers cachés compris, sans dossier englobant).
declare(strict_types=1);

if ($argc !== 3) {
    fwrite(STDERR, "Usage : php creer-zip.php <dossier> <fichier.zip>\n");
    exit(2);
}
[$src, $dest] = [rtrim($argv[1], '/'), $argv[2]];
if (!is_dir($src)) {
    fwrite(STDERR, "Dossier introuvable : $src\n");
    exit(2);
}
if (is_file($dest)) {
    unlink($dest);
}
$zip = new ZipArchive();
if ($zip->open($dest, ZipArchive::CREATE) !== true) {
    fwrite(STDERR, "Impossible de créer $dest\n");
    exit(1);
}
$files = [];
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS));
foreach ($it as $f) {
    if ($f->isFile()) {
        $files[] = substr($f->getPathname(), strlen($src) + 1);
    }
}
sort($files);
foreach ($files as $rel) {
    $zip->addFile("$src/$rel", $rel);
    $zip->setExternalAttributesName($rel, ZipArchive::OPSYS_UNIX, 0100644 << 16);
}
if (!$zip->close()) {
    fwrite(STDERR, "Échec de l'écriture de $dest\n");
    exit(1);
}
echo count($files) . " fichiers\n";
