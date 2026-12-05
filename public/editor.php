<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

use App\Config;
use App\Helpers\Security;

$nav = [
    'Build' => [
        'profile' => ['user', 'Profile'],
        'templates' => ['layout-template', 'Templates'],
        'import' => ['upload', 'Import README'],
        'layout' => ['layers', 'Sections'],
        'about' => ['book-open', 'About Me'],
        'tech' => ['code-xml', 'Tech Stack'],
        'social' => ['share-2', 'Social Links'],
    ],
    'Showcase' => [
        'stats' => ['chart-column', 'Statistics'],
        'trophies' => ['trophy', 'Trophies'],
        'projects' => ['folder-git-2', 'Projects'],
        'badges' => ['badge', 'Badges'],
    ],
    'Extras' => [
        'donations' => ['hand-heart', 'Donations'],
        'fun' => ['smile', 'Fun Components'],
        'visitor' => ['eye', 'Visitor Counter'],
        'custom' => ['file-plus-2', 'Custom Sections'],
        'settings' => ['settings', 'Settings'],
    ],
];

$config = [
    'appName'  => Config::get('app.name'),
    'version'  => Config::get('app.version'),
    'base'     => base_path(),
    'selfBase' => Security::baseUrl(),
    'sprite'   => asset('assets/icons/general/sprite.svg'),
    'counter'  => Config::get('visitor.driver') !== 'disabled',
    'features' => [
        'oauth' => App\Services\GitHubOAuth::enabled(),
        'accounts' => App\Services\GitHubOAuth::enabled() && (bool) Config::get('accounts.enabled'),
        'ai' => App\Services\AiService::enabled(),
    ],
    'providers'=> array_filter((array) Config::get('providers', []), static fn ($v) => is_string($v) && str_starts_with($v, 'https://')),
];

page_header([
    'title' => 'Editor',
    'bodyClass' => 'editor-page',
    'editor' => true,
    'css' => ['assets/css/editor.css', 'assets/css/preview.css'],
]);
?>
<header class="ed-topbar">
  <a class="brand" href="<?= e(url('')) ?>" aria-label="<?= e(Config::get('app.name')) ?>">
    <img src="<?= e(asset('assets/images/logo.svg')) ?>" alt="" width="32" height="32">
    <span class="brand-name"><?= e(Config::get('app.name')) ?><small>Profile README Editor</small></span>
  </a>
  <form class="gh-fetch" id="gh-form" autocomplete="off" novalidate>
    <div class="input-icon">
      <?= icon('github') ?>
      <label class="sr-only" for="gh-username">GitHub username</label>
      <input type="text" id="gh-username" name="username" placeholder="Enter your GitHub username…" maxlength="39" spellcheck="false" autocapitalize="off" inputmode="text">
    </div>
    <button class="btn btn-primary" type="submit" id="gh-submit" aria-label="Fetch Profile"><?= icon('search') ?><span class="tb-label">Fetch Profile</span></button>
  </form>
  <div class="spacer"></div>
  <div class="tb-group">
    <button class="btn btn-ghost btn-icon" type="button" id="btn-undo" aria-label="Undo" title="Undo (Ctrl+Z)" disabled><?= icon('undo-2') ?></button>
    <button class="btn btn-ghost btn-icon" type="button" id="btn-redo" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled><?= icon('redo-2') ?></button>
  </div>
  <span class="tb-sep"></span>
  <button class="btn btn-outline tb-preview-toggle" type="button" id="btn-preview-toggle" aria-controls="preview" aria-expanded="false" aria-label="Preview"><?= icon('panel-right') ?><span class="tb-label">Preview</span></button>
  <button class="btn btn-outline tb-copy" type="button" data-action="copy" aria-label="Copy Markdown"><?= icon('copy') ?><span class="tb-label">Copy</span></button>
  <button class="btn btn-primary tb-download" type="button" data-action="download" aria-label="Download README.md"><?= icon('download') ?><span class="tb-label">Download</span></button>
  <span id="account-slot"></span>
  <?php language_switcher(); ?>
  <?php theme_toggle(); ?>
</header>

<div class="ed-main">
  <nav class="ed-sidebar" id="ed-nav" aria-label="Editor sections">
    <?php foreach ($nav as $group => $items): ?>
      <div class="ed-nav-label"><?= e($group) ?></div>
      <?php foreach ($items as $id => [$ic, $label]): ?>
        <button type="button" class="ed-nav-item" data-panel="<?= e($id) ?>"><?= icon($ic) ?><span><?= e($label) ?></span><i class="state-dot" aria-hidden="true"></i></button>
      <?php endforeach; ?>
    <?php endforeach; ?>
    <div class="promo">
      <strong>👑 Free forever</strong>
      <span class="muted">No sign-up. Your work is saved in this browser.</span>
    </div>
  </nav>

  <main class="ed-panel" id="main" tabindex="-1">
    <div class="panel-inner" id="panel-root">
      <noscript><p class="notice warn">The editor needs JavaScript to build your README. Everything runs locally in your browser.</p></noscript>
      <div class="panel-loading"><?= icon('loader-circle', 'icon spin') ?> Loading editor…</div>
    </div>
  </main>

  <aside class="ed-preview" id="preview" aria-label="README preview">
    <div class="pv-bar">
      <div class="pv-tabs" role="tablist">
        <button type="button" role="tab" id="tab-preview" aria-selected="true" aria-controls="pv-view-preview"><?= icon('eye', 'icon icon-sm') ?> Preview</button>
        <button type="button" role="tab" id="tab-markdown" aria-selected="false" aria-controls="pv-view-markdown"><?= icon('file-code-2', 'icon icon-sm') ?> Markdown</button>
      </div>
      <span class="spacer"></span>
      <div class="segmented" role="group" aria-label="Preview theme">
        <button type="button" data-pv-theme="light" aria-pressed="false" title="Light preview"><?= icon('sun', 'icon icon-sm') ?><span class="sr-only">Light</span></button>
        <button type="button" data-pv-theme="dark" aria-pressed="true" title="Dark preview"><?= icon('moon', 'icon icon-sm') ?><span class="sr-only">Dark</span></button>
      </div>
      <button class="btn btn-ghost btn-sm btn-icon pv-close" type="button" id="btn-preview-close" aria-label="Close preview"><?= icon('x') ?></button>
    </div>
    <div class="pv-scroll">
      <details class="pv-checklist" id="pv-checklist" hidden>
        <summary><span class="ck-score" id="ck-score">0/0</span><span class="ck-title">Profile checklist</span><span class="ck-sub muted" id="ck-sub"></span></summary>
        <ul class="ck-list" id="ck-list"></ul>
      </details>
      <div class="pv-warnings" id="pv-warnings" aria-live="polite"></div>
      <div id="pv-view-preview" role="tabpanel" aria-labelledby="tab-preview">
        <div class="pv-frame" id="pv-frame" data-pv-theme="dark">
          <div class="pv-frame-head"><?= icon('book-open') ?><span>README.md</span><span class="spacer"></span><span class="pv-stats" id="pv-stats"></span></div>
          <div class="markdown-body" id="pv-body"><p class="pv-empty">Your README preview will appear here.</p></div>
        </div>
        <p class="pv-note">Preview is an approximation — GitHub's renderer may differ slightly.</p>
      </div>
      <div id="pv-view-markdown" role="tabpanel" aria-labelledby="tab-markdown" hidden>
        <label class="sr-only" for="md-source">Generated Markdown</label>
        <textarea class="md-source" id="md-source" readonly spellcheck="false"></textarea>
      </div>
    </div>
    <div class="ed-actions">
      <button class="btn btn-outline" type="button" data-action="copy"><?= icon('copy') ?> Copy Markdown</button>
      <button class="btn btn-primary" type="button" data-action="download"><?= icon('download') ?> Download README.md</button>
    </div>
  </aside>
</div>

<nav class="ed-mobile-bar" aria-label="Editor actions">
  <div class="segmented" role="group" aria-label="View">
    <button type="button" data-mobile-view="edit" aria-pressed="true"><?= icon('pencil', 'icon icon-sm') ?> Edit</button>
    <button type="button" data-mobile-view="preview" aria-pressed="false"><?= icon('eye', 'icon icon-sm') ?> Preview</button>
  </div>
  <button class="btn btn-outline" type="button" data-action="copy" aria-label="Copy Markdown"><?= icon('copy') ?></button>
  <button class="btn btn-primary" type="button" data-action="download" aria-label="Download README.md"><?= icon('download') ?></button>
</nav>

<div class="toast-stack" id="toasts" role="status" aria-live="polite"></div>
<script type="application/json" id="gps-config"><?= json_encode($config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES) ?></script>
<?php i18n_scripts(); ?>
<script src="<?= e(asset('assets/vendor/marked.min.js')) ?>" defer></script>
<script src="<?= e(asset('assets/vendor/purify.min.js')) ?>" defer></script>
<script type="module" src="<?= e(asset('assets/js/editor.js')) ?>"></script>
</body>
</html>
