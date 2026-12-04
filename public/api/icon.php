<?php
declare(strict_types=1);

/**
 * GET /api/icon.php?slug=python&color=3776AB
 * Serves a bundled Simple Icons SVG recoloured — an alternative to the Simple
 * Icons CDN for "self-hosted" tech-stack icons in generated READMEs.
 * Only files that already exist in assets/icons are served; no remote fetches.
 */
require dirname(__DIR__, 2) . '/app/bootstrap.php';

use App\Helpers\Response;
use App\Helpers\Validator;

Response::methodGuard();
$slug = is_string($_GET['slug'] ?? null) ? strtolower($_GET['slug']) : '';
if (!preg_match('/^[a-z0-9]{1,60}$/', $slug)) {
    http_response_code(404);
    exit;
}
$file = null;
foreach (['technologies', 'social'] as $dir) {
    $candidate = dirname(__DIR__) . "/assets/icons/$dir/$slug.svg";
    if (is_file($candidate)) {
        $file = $candidate;
        break;
    }
}
if ($file === null) {
    http_response_code(404);
    exit;
}
$color = Validator::color($_GET['color'] ?? null, '');
$svg = (string) file_get_contents($file);
if ($color !== '') {
    $svg = preg_replace('/<svg /', '<svg fill="#' . $color . '" ', $svg, 1);
}
Response::svg($svg, false);
