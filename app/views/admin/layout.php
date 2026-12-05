<?php
/**
 * Admin layout. Variables in scope: $page, $data, $flash, $csrf.
 * @var string $page
 */
declare(strict_types=1);

use App\Config;

$nav = [
    'dashboard' => ['gauge', 'Dashboard'],
    'counters' => ['eye', 'Visitor counters'],
    'technologies' => ['code-xml', 'Technologies'],
    'templates' => ['layout-template', 'Templates'],
    'settings' => ['settings', 'Settings & providers'],
    'cache' => ['refresh-cw', 'Cache'],
    'logs' => ['file-code-2', 'Error log'],
];

/** Hidden CSRF field for every admin form. */
function csrf_field(string $csrf): string
{
    return '<input type="hidden" name="csrf" value="' . e($csrf) . '">';
}

function admin_link(string $page, array $q = []): string
{
    return 'index.php?' . http_build_query(['page' => $page] + $q);
}

function bytes(int $b): string
{
    return $b >= 1048576 ? round($b / 1048576, 1) . ' MB' : ($b >= 1024 ? round($b / 1024, 1) . ' KB' : $b . ' B');
}
?>
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($nav[$page][1]) ?> · Admin · <?= e(Config::get('app.name')) ?></title>
<link rel="icon" href="<?= e(asset('favicon.svg')) ?>" type="image/svg+xml">
<script src="<?= e(asset('assets/js/theme-init.js')) ?>"></script>
<link rel="stylesheet" href="<?= e(asset('assets/css/app.css')) ?>">
<link rel="stylesheet" href="<?= e(asset('assets/css/editor.css')) ?>">
<link rel="stylesheet" href="<?= e(asset('assets/css/admin.css')) ?>">
</head>
<body class="admin-page">
<a class="skip-link" href="#main">Skip to content</a>
<header class="ad-topbar">
  <a class="brand" href="<?= e(url('')) ?>" aria-label="<?= e(Config::get('app.name')) ?>">
    <img src="<?= e(asset('assets/images/logo.svg')) ?>" alt="" width="30" height="30">
    <span><?= e(Config::get('app.name')) ?><small>Admin</small></span>
  </a>
  <span class="spacer"></span>
  <a class="btn btn-ghost btn-sm" href="<?= e(url('editor.php')) ?>"><?= icon('external-link', 'icon icon-sm') ?> Open editor</a>
  <?php theme_toggle(); ?>
  <form method="post" action="index.php">
    <?= csrf_field($csrf) ?>
    <input type="hidden" name="action" value="logout">
    <button class="btn btn-outline btn-sm" type="submit"><?= icon('lock', 'icon icon-sm') ?> Sign out</button>
  </form>
</header>
<div class="ad-main">
  <nav class="ed-sidebar" aria-label="Admin">
    <?php foreach ($nav as $id => [$ic, $label]): ?>
      <a class="ed-nav-item" href="<?= e(admin_link($id)) ?>"<?= $id === $page ? ' aria-current="true"' : '' ?>><?= icon($ic) ?><span><?= e($label) ?></span></a>
    <?php endforeach; ?>
  </nav>
  <main class="ad-content" id="main" tabindex="-1">
    <?php if ($flash): ?>
      <div class="ad-flash <?= e($flash['type']) ?>" role="<?= $flash['type'] === 'error' ? 'alert' : 'status' ?>"><?= icon($flash['type'] === 'error' ? 'circle-alert' : 'check') ?><span><?= e($flash['text']) ?></span></div>
    <?php endif; ?>
    <?php require __DIR__ . '/' . $page . '.php'; ?>
  </main>
</div>
<script type="module" src="<?= e(asset('assets/js/app.js')) ?>"></script>
<script type="module" src="<?= e(asset('assets/js/admin.js')) ?>"></script>
</body>
</html>
