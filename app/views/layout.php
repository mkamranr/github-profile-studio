<?php
declare(strict_types=1);

use App\Config;
use App\Helpers\Response;
use App\Helpers\Security;

/** Shared page helpers: base URL, asset versioning, icons, header and footer. */

function base_path(): string
{
    static $base = null;
    if ($base === null) {
        $dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
        $dir = preg_replace('#/(admin|api)$#', '', rtrim($dir, '/')) ?? '';
        $base = rtrim($dir, '/') . '/';
    }
    return $base;
}

function url(string $path = ''): string
{
    return base_path() . ltrim($path, '/');
}

/** Asset URL with a file-modification version for cache busting. */
function asset(string $path): string
{
    $file = Config::get('paths.public') . '/' . ltrim($path, '/');
    $v = is_file($file) ? (string) filemtime($file) : Config::get('app.version');
    return url($path) . '?v=' . $v;
}

function icon(string $name, string $class = 'icon'): string
{
    static $sprite = null;
    $sprite ??= asset('assets/icons/general/sprite.svg');
    return '<svg class="' . Security::e($class) . '" aria-hidden="true" focusable="false"><use href="' . Security::e($sprite) . '#i-' . Security::e($name) . '"></use></svg>';
}

function e(mixed $v): string
{
    return Security::e($v);
}

/**
 * @param array{title?: string, description?: string, active?: string, bodyClass?: string, css?: string[], editor?: bool} $o
 */
function page_header(array $o = []): void
{
    Response::securityHeaders(true);
    header('Content-Type: text/html; charset=utf-8');
    $app = (string) Config::get('app.name');
    $title = isset($o['title']) ? $o['title'] . ' · ' . $app : $app . ' — GitHub Profile README Generator';
    $desc = $o['description'] ?? 'Create a beautiful GitHub profile README in minutes. Templates, stats, tech stack badges and social links — free, no sign-up.';
    $active = $o['active'] ?? '';
    $css = array_merge(['assets/css/app.css'], $o['css'] ?? [], ['assets/css/responsive.css']);
    ?>
<!DOCTYPE html>
<html lang="<?= e(App\I18n::current()) ?>" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($desc) ?>">
<meta name="color-scheme" content="dark light">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($desc) ?>">
<meta property="og:type" content="website">
<link rel="icon" href="<?= e(asset('favicon.svg')) ?>" type="image/svg+xml">
<script src="<?= e(asset('assets/js/theme-init.js')) ?>"></script>
<?php foreach ($css as $file): ?>
<link rel="stylesheet" href="<?= e(asset($file)) ?>">
<?php endforeach; ?>
</head>
<body class="<?= e($o['bodyClass'] ?? '') ?>" data-base="<?= e(base_path()) ?>">
<a class="skip-link" href="#main">Skip to content</a>
<?php if (empty($o['editor'])): ?>
<header class="site-header">
  <div class="container inner">
    <a class="brand" href="<?= e(url('')) ?>" aria-label="<?= e($app) ?>">
      <img src="<?= e(asset('assets/images/logo.svg')) ?>" alt="" width="34" height="34">
      <span><?= e($app) ?><small>GitHub Profile README Generator</small></span>
    </a>
    <button class="btn btn-ghost btn-icon nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav" data-nav-toggle><?= icon('menu') ?></button>
    <nav class="site-nav" id="site-nav" aria-label="Main">
      <?php foreach (['home' => ['', 'Home'], 'templates' => ['templates.php', 'Templates'], 'features' => ['index.php#features', 'Features'], 'components' => ['components.php', 'Components'], 'docs' => ['documentation.php', 'Documentation']] as $key => [$href, $label]): ?>
        <a href="<?= e(url($href)) ?>"<?= $active === $key ? ' aria-current="page"' : '' ?>><?= e($label) ?></a>
      <?php endforeach; ?>
    </nav>
    <div class="header-actions">
      <a class="btn btn-ghost btn-sm gh-star" href="<?= e(Config::get('app.repo_url')) ?>" rel="noopener" target="_blank"><?= icon('github', 'icon icon-sm') ?> GitHub</a>
      <?php language_switcher(); ?>
      <?php theme_toggle(); ?>
    </div>
  </div>
</header>
<?php endif;
}

function language_switcher(): void
{
    $langs = App\I18n::languages();
    if (count($langs) < 2) {
        return;
    }
    $cur = App\I18n::current();
    echo '<label class="sr-only" for="lang-switch">Language</label>';
    echo '<select id="lang-switch" class="lang-switch" data-lang-switch data-no-i18n title="Language">';
    foreach ($langs as $code => $name) {
        echo '<option value="' . e($code) . '"' . ($code === $cur ? ' selected' : '') . '>' . e($name) . '</option>';
    }
    echo '</select>';
}

/** Dictionary + translator; call right before the closing </body>. */
function i18n_scripts(): void
{
    $json = App\I18n::dictionaryJson();
    if ($json === '') {
        return;
    }
    echo '<script type="application/json" id="gps-i18n">' . $json . '</script>' . "\n";
    echo '<script src="' . e(asset('assets/js/i18n.js')) . '"></script>' . "\n";
}

function theme_toggle(): void
{
    ?>
<button class="btn btn-ghost btn-icon theme-toggle" type="button" data-theme-toggle aria-label="Switch colour theme" title="Switch light/dark theme">
  <span class="when-dark"><?= icon('sun') ?></span><span class="when-light"><?= icon('moon') ?></span>
</button>
<?php
}

function page_footer(array $scripts = ['assets/js/app.js']): void
{
    $app = (string) Config::get('app.name');
    ?>
<footer class="site-footer">
  <div class="container inner">
    <span>© <?= date('Y') ?> <?= e($app) ?> · Free and open source. No sign-up, no tracking.</span>
    <nav aria-label="Footer">
      <a href="<?= e(url('editor.php')) ?>">Editor</a>
      <a href="<?= e(url('templates.php')) ?>">Templates</a>
      <a href="<?= e(url('documentation.php')) ?>">Docs</a>
      <a href="<?= e(url('documentation.php#privacy')) ?>">Privacy</a>
      <a href="<?= e(Config::get('app.repo_url')) ?>" rel="noopener" target="_blank">Source</a>
    </nav>
  </div>
</footer>
<div class="toast-stack" id="toasts" role="status" aria-live="polite"></div>
<?php i18n_scripts(); ?>
<?php foreach ($scripts as $s): ?>
<script type="module" src="<?= e(asset($s)) ?>"></script>
<?php endforeach; ?>
</body>
</html>
<?php
}

/** Loads a JSON data file from public/data (static catalogs). */
function data_file(string $name): array
{
    $file = Config::get('paths.public') . '/data/' . basename($name) . '.json';
    $json = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
    return is_array($json) ? $json : [];
}
