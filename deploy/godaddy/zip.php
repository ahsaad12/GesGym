<?php

// php zip.php <folder> <file.zip>: used by build.mjs. The zip tools of Windows make every file
// writable for everyone on Linux, and web servers refuse to run such files.

[, $folder, $file] = $argv;
$zip = new ZipArchive;
if ($zip->open($file, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
    exit("Cannot write $file.\n");
}

$items = new RecursiveIteratorIterator(
    new RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS),
    RecursiveIteratorIterator::SELF_FIRST,
);
foreach ($items as $item) {
    $name = str_replace('\\', '/', substr($item->getPathname(), strlen($folder) + 1));
    if ($item->isDir()) {
        $zip->addEmptyDir($name);
        $zip->setExternalAttributesName("$name/", ZipArchive::OPSYS_UNIX, 040755 << 16);
    } else {
        $zip->addFile($item->getPathname(), $name);
        $zip->setExternalAttributesName($name, ZipArchive::OPSYS_UNIX, 0100644 << 16);
    }
}

exit($zip->close() ? 0 : 1);
