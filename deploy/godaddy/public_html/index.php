<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// The app is in the folder "gesgym", outside the folder that visitors can reach. That is next to
// public_html, or higher up when the site has a folder of its own in there.
$app = null;
for ($folder = __DIR__, $i = 0; $i < 4 && ! $app; $i++) {
    $folder = dirname($folder);
    $app = is_file("$folder/gesgym/vendor/autoload.php") ? "$folder/gesgym" : null;
}
if (! $app) {
    http_response_code(500);
    exit('The folder "gesgym" is missing.');
}

if (file_exists($maintenance = "$app/storage/framework/maintenance.php")) {
    require $maintenance;
}

require "$app/vendor/autoload.php";

/** @var Application $laravel */
$laravel = require_once "$app/bootstrap/app.php";

$laravel->handleRequest(Request::capture());
