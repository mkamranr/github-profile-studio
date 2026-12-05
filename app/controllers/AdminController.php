<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config;
use App\Helpers\Response;
use App\Helpers\Validator;
use App\Services\AdminAuth;
use App\Services\CacheService;
use App\Services\CatalogService;
use App\Services\Database;
use App\Services\LogService;
use App\Services\SettingsStore;
use App\Services\VisitorService;

/**
 * Optional admin panel. Front controllers: public/admin/index.php (pages and
 * actions) and public/admin/login.php. Every page is GET; every change is a
 * CSRF-protected POST followed by a redirect (post/redirect/get).
 */
final class AdminController
{
    private const PAGES = ['dashboard', 'counters', 'technologies', 'templates', 'settings', 'cache', 'logs'];

    private CatalogService $catalog;

    public function __construct()
    {
        $this->catalog = new CatalogService();
    }

    /* ------------------------------------------------------------------ */

    public function login(): void
    {
        $this->boot();
        if (AdminAuth::check()) {
            $this->redirect('index.php');
        }
        $error = null;
        $hash = null;
        $setup = !AdminAuth::configured() || isset($_GET['setup']);

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            if (!AdminAuth::verifyCsrf($_POST['csrf'] ?? null)) {
                $error = 'Your form expired. Please try again.';
            } elseif (($_POST['action'] ?? '') === 'hash') {
                // Helper for first-time setup: hashes a password so it can be pasted into config.php.
                // Nothing is stored. Rate-limited like sign-in.
                $pw = (string) ($_POST['new_password'] ?? '');
                $rl = (new \App\Middleware\RateLimiter())->hit('admin_login', \App\Helpers\Security::clientHash('admin-hash'));
                if (!$rl['allowed']) {
                    $error = 'Too many attempts. Please wait a few minutes.';
                } elseif (mb_strlen($pw) < 12) {
                    $error = 'Use at least 12 characters.';
                } else {
                    $hash = password_hash($pw, PASSWORD_DEFAULT);
                }
            } else {
                $r = AdminAuth::attempt((string) ($_POST['username'] ?? ''), (string) ($_POST['password'] ?? ''));
                if ($r['ok']) {
                    $this->redirect('index.php');
                }
                $error = $r['error'];
            }
        }
        $flash = AdminAuth::flash();
        $csrf = AdminAuth::csrfToken();
        $configured = AdminAuth::configured();
        require BASE_PATH . '/app/views/admin/login.php';
    }

    public function index(): void
    {
        $this->boot();
        if (!AdminAuth::check()) {
            $this->redirect('login.php');
        }
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            $this->handlePost();
            return;
        }
        $requested = $_GET['page'] ?? 'dashboard';
        $page = is_string($requested) && in_array($requested, self::PAGES, true) ? $requested : 'dashboard';
        $data = $this->{'page' . ucfirst($page)}();
        $flash = AdminAuth::flash();
        $csrf = AdminAuth::csrfToken();
        require BASE_PATH . '/app/views/admin/layout.php';
    }

    /* ------------------------------------------------------------------ */

    private function boot(): void
    {
        if (!AdminAuth::enabled()) {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            exit('Not found');
        }
        if (!AdminAuth::ipAllowed()) {
            http_response_code(403);
            header('Content-Type: text/plain; charset=utf-8');
            exit('Forbidden');
        }
        Response::securityHeaders(true);
        header('X-Frame-Options: DENY');
        header('Cache-Control: no-store, max-age=0');
        header('X-Robots-Tag: noindex, nofollow');
        header('Content-Type: text/html; charset=utf-8');
        $path = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/admin/index.php')), '/') . '/';
        AdminAuth::start($path);
    }

    private function redirect(string $to): never
    {
        header('Location: ' . $to, true, 303);
        exit;
    }

    private function back(string $page, array $query = []): never
    {
        $this->redirect('index.php?' . http_build_query(['page' => $page] + $query));
    }

    private function ok(string $text): void
    {
        AdminAuth::flash('success', $text);
    }

    private function fail(string $text): void
    {
        AdminAuth::flash('error', $text);
    }

    /* ---------------------------- Pages ------------------------------- */

    private function pageDashboard(): array
    {
        $visitors = new VisitorService();
        $counter = ['counters' => 0, 'views' => 0, 'error' => null];
        if ($visitors->enabled()) {
            try {
                $counter = $visitors->repository()->stats() + ['error' => null];
            } catch (\Throwable $e) {
                $counter['error'] = 'Counter storage unavailable.';
            }
        }
        $cacheStats = (new CacheService())->stats();
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 80) === 443;
        $warnings = [];
        if (!$https) {
            $warnings[] = 'This connection is not HTTPS. Enable SSL before using the admin panel on a public server.';
        }
        if (Config::get('app.env') === 'development') {
            $warnings[] = '"app.env" is "development": PHP errors are shown to visitors.';
        }
        $salt = (string) Config::get('visitor.hash_salt', '');
        if (Config::get('visitor.count_policy') === 'daily_unique' && ($salt === '' || str_starts_with($salt, 'change-me'))) {
            $warnings[] = 'Set a random "visitor.hash_salt" in config.php when using daily_unique counting.';
        }
        if (!$this->catalog->writable('technologies') || !$this->catalog->writable('templates')) {
            $warnings[] = 'public/data is not writable, so the technology catalog and templates cannot be edited here.';
        }
        if (Config::get('admin.allowed_ips', []) === []) {
            $warnings[] = 'Tip: restrict the admin panel to your IP with "admin.allowed_ips" in config.php.';
        }
        return [
            'checks' => [
                'PHP version' => [version_compare(PHP_VERSION, '8.2.0', '>='), PHP_VERSION],
                'cURL extension' => [extension_loaded('curl'), extension_loaded('curl') ? 'loaded' : 'missing'],
                'Cache writable' => [(new CacheService())->isWritable(), ''],
                'Visitor counter' => [$counter['error'] === null, $visitors->driver() . ($counter['error'] ? ' — ' . $counter['error'] : '')],
                'Database' => $this->dbStatus($visitors),
                'HTTPS' => [$https, $https ? 'on' : 'off'],
                'GitHub sign-in (optional)' => [true, \App\Services\GitHubOAuth::enabled() ? 'enabled' : 'off'],
                'Saved profiles (optional)' => [true, \App\Services\GitHubOAuth::enabled() && Config::get('accounts.enabled') ? 'enabled (' . Config::get('accounts.driver') . ')' : 'off'],
                'AI suggestions (optional)' => [true, \App\Services\AiService::enabled() ? 'enabled — model ' . Config::get('ai.model') : 'off'],
            ],
            'counter' => $counter,
            'technologies' => count($this->catalog->read('technologies')['items'] ?? []),
            'templates' => count($this->catalog->read('templates')['templates'] ?? []),
            'cacheFiles' => array_sum(array_column($cacheStats, 'files')),
            'cacheBytes' => array_sum(array_column($cacheStats, 'bytes')),
            'logBytes' => (new LogService())->size(),
            'warnings' => $warnings,
        ];
    }

    private function dbStatus(VisitorService $v): array
    {
        if ($v->driver() !== 'mysql') {
            return [true, 'not used'];
        }
        try {
            Database::connection()->query('SELECT 1');
            return [true, 'connected'];
        } catch (\Throwable) {
            return [false, 'cannot connect'];
        }
    }

    private function pageCounters(): array
    {
        $v = new VisitorService();
        $q = substr(trim((string) ($_GET['q'] ?? '')), 0, 39);
        $p = Validator::int($_GET['p'] ?? '1', 1, 100000, 1);
        if (!$v->enabled()) {
            return ['disabled' => true, 'q' => $q];
        }
        try {
            $list = $v->repository()->list($q, 50, ($p - 1) * 50);
            return ['disabled' => false, 'q' => $q, 'p' => $p, 'items' => $list['items'], 'total' => $list['total'], 'driver' => $v->driver()];
        } catch (\Throwable $e) {
            return ['disabled' => false, 'error' => 'Counter storage is unavailable: check the database settings.', 'q' => $q, 'p' => 1, 'items' => [], 'total' => 0, 'driver' => $v->driver()];
        }
    }

    private function pageTechnologies(): array
    {
        $data = $this->catalog->read('technologies');
        $items = $data['items'] ?? [];
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $cat = (string) ($_GET['cat'] ?? '');
        $filtered = array_values(array_filter($items, static fn ($i) => ($q === '' || str_contains(strtolower($i['name']), $q) || str_contains($i['id'], $q))
            && ($cat === '' || $i['category'] === $cat)));
        usort($filtered, static fn ($a, $b) => strcasecmp($a['name'], $b['name']));
        $p = Validator::int($_GET['p'] ?? '1', 1, 1000, 1);
        $edit = null;
        if (isset($_GET['edit'])) {
            foreach ($items as $i) {
                if ($i['id'] === $_GET['edit']) {
                    $edit = $i;
                }
            }
        }
        if (isset($_GET['new'])) {
            $edit = ['id' => '', 'name' => '', 'category' => $cat ?: ($data['categories'][0]['id'] ?? ''), 'color' => '#6E40C9', 'logo' => '', 'popular' => false, '_new' => true];
        }
        return [
            'categories' => $data['categories'] ?? [],
            'items' => array_slice($filtered, ($p - 1) * 50, 50),
            'total' => count($filtered),
            'all' => count($items),
            'q' => $q, 'cat' => $cat, 'p' => $p, 'edit' => $edit,
            'writable' => $this->catalog->writable('technologies'),
            'backups' => array_slice($this->catalog->backups('technologies'), 0, 5),
        ];
    }

    private function pageTemplates(): array
    {
        $templates = $this->catalog->read('templates')['templates'] ?? [];
        $edit = null;
        $draft = $_SESSION['tpl_draft'] ?? null;
        unset($_SESSION['tpl_draft']);
        if (isset($_GET['edit'])) {
            foreach ($templates as $t) {
                if ($t['id'] === $_GET['edit']) {
                    $edit = ['original' => $t['id'], 'json' => json_encode($t, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)];
                }
            }
        }
        if (isset($_GET['new'])) {
            $edit = ['original' => '', 'json' => json_encode([
                'id' => 'my-template', 'name' => 'My Template', 'accent' => '#7C3AED', 'description' => 'Describe who this template is for.',
                'sections' => ['header', 'about', 'tech_stack', 'github_stats', 'social'],
                'header' => ['style' => 'centered', 'greeting' => "Hi 👋, I'm"], 'align' => 'center', 'dividers' => true,
                'headings' => ['about' => '🚀 About Me', 'tech_stack' => '🛠️ Tech Stack', 'github_stats' => '📊 Stats', 'social' => '🌐 Connect'],
                'tech' => ['style' => 'badges', 'badgeStyle' => 'for-the-badge'], 'social' => ['style' => 'badges', 'badgeStyle' => 'for-the-badge'],
                'stats' => ['theme' => 'tokyonight', 'layout' => 'side-by-side', 'showStats' => true, 'showLangs' => true, 'showStreak' => true, 'showActivity' => false, 'hideBorder' => true],
                'starter' => ['tagline' => 'Software Developer', 'tech' => ['javascript', 'python', 'git']],
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)];
        }
        if (is_array($draft)) {
            $edit = $draft; // re-show the user's text after a validation error
        }
        return [
            'templates' => $templates, 'edit' => $edit,
            'writable' => $this->catalog->writable('templates'),
            'backups' => array_slice($this->catalog->backups('templates'), 0, 5),
            'sectionIds' => CatalogService::SECTION_IDS,
        ];
    }

    private function pageSettings(): array
    {
        return [
            'values' => [
                'app.name' => Config::get('app.name'), 'app.repo_url' => Config::get('app.repo_url'), 'app.url' => Config::get('app.url'),
                'visitor.driver' => Config::get('visitor.driver'), 'visitor.count_policy' => Config::get('visitor.count_policy'),
                'rate_limits.github.0' => Config::get('rate_limits.github')[0] ?? 30, 'rate_limits.github.1' => Config::get('rate_limits.github')[1] ?? 60,
                'rate_limits.visitor.0' => Config::get('rate_limits.visitor')[0] ?? 120, 'rate_limits.visitor.1' => Config::get('rate_limits.visitor')[1] ?? 60,
            ],
            'providers' => (array) Config::get('providers', []),
            'providerKeys' => SettingsStore::PROVIDERS,
            'defaults' => data_file('components')['providers'] ?? [],
            'overrides' => SettingsStore::read((string) Config::get('paths.storage')),
        ];
    }

    private function pageCache(): array
    {
        return ['stats' => (new CacheService())->stats()];
    }

    private function pageLogs(): array
    {
        $logs = new LogService();
        return ['lines' => array_reverse($logs->tail(200)), 'bytes' => $logs->size()];
    }

    /* ---------------------------- Actions ----------------------------- */

    private function handlePost(): void
    {
        if (!AdminAuth::verifyCsrf($_POST['csrf'] ?? null)) {
            $this->fail('Security check failed (the form may have expired). Please try again.');
            $this->back('dashboard');
        }
        $action = (string) ($_POST['action'] ?? '');
        match ($action) {
            'logout' => $this->doLogout(),
            'counter_set' => $this->doCounterSet(),
            'counter_delete' => $this->doCounterDelete(),
            'tech_save' => $this->doTechSave(),
            'tech_delete' => $this->doTechDelete(),
            'tpl_save' => $this->doTemplateSave(),
            'tpl_delete' => $this->doTemplateDelete(),
            'tpl_move' => $this->doTemplateMove(),
            'tpl_duplicate' => $this->doTemplateDuplicate(),
            'restore' => $this->doRestore(),
            'settings_save' => $this->doSettingsSave(),
            'providers_save' => $this->doProvidersSave(),
            'cache_clear' => $this->doCacheClear(),
            'logs_clear' => $this->doLogsClear(),
            default => $this->back('dashboard'),
        };
    }

    private function doLogout(): never
    {
        AdminAuth::logout();
        $this->redirect('login.php');
    }

    private function doCounterSet(): never
    {
        $u = Validator::githubUsername($_POST['username'] ?? null);
        $n = Validator::int($_POST['total'] ?? '', 0, 1_000_000_000, -1);
        if ($u === null || $n < 0) {
            $this->fail('Enter a valid username and a whole number of views.');
        } else {
            try {
                (new VisitorService())->repository()->set($u, $n);
                $this->ok("Counter for $u set to " . number_format($n) . '.');
            } catch (\Throwable) {
                $this->fail('Counter storage is unavailable.');
            }
        }
        $this->back('counters', ['q' => $_POST['q'] ?? '']);
    }

    private function doCounterDelete(): never
    {
        $u = Validator::githubUsername($_POST['username'] ?? null);
        try {
            if ($u !== null && (new VisitorService())->repository()->delete($u)) {
                $this->ok("Counter for $u deleted.");
            } else {
                $this->fail('Counter not found.');
            }
        } catch (\Throwable) {
            $this->fail('Counter storage is unavailable.');
        }
        $this->back('counters', ['q' => $_POST['q'] ?? '']);
    }

    private function doTechSave(): never
    {
        if (!$this->catalog->writable('technologies')) {
            $this->fail('public/data/technologies.json is not writable.');
            $this->back('technologies');
        }
        $data = $this->catalog->read('technologies');
        [$errors, $item] = $this->catalog->validateTech($_POST, $data['categories'] ?? []);
        $original = (string) ($_POST['original_id'] ?? '');
        $ids = array_column($data['items'], 'id');
        if ($item['id'] !== $original && in_array($item['id'], $ids, true)) {
            $errors[] = 'Another technology already uses that ID.';
        }
        if ($errors) {
            $this->fail(implode(' ', $errors));
            $this->back('technologies', $original !== '' ? ['edit' => $original] : ['new' => 1]);
        }
        $idx = array_search($original, $ids, true);
        if ($original !== '' && $idx !== false) {
            $data['items'][$idx] = $item;
        } else {
            $data['items'][] = $item;
        }
        $this->catalog->write('technologies', $data)
            ? $this->ok("Saved {$item['name']}.")
            : $this->fail('Could not write technologies.json.');
        $this->back('technologies', ['q' => $item['name']]);
    }

    private function doTechDelete(): never
    {
        $data = $this->catalog->read('technologies');
        $id = (string) ($_POST['id'] ?? '');
        $before = count($data['items'] ?? []);
        $data['items'] = array_values(array_filter($data['items'] ?? [], static fn ($i) => $i['id'] !== $id));
        if (count($data['items']) === $before) {
            $this->fail('Technology not found.');
        } else {
            $this->catalog->write('technologies', $data) ? $this->ok("Deleted \"$id\". A backup was saved.") : $this->fail('Could not write technologies.json.');
        }
        $this->back('technologies');
    }

    private function templatesData(): array
    {
        $d = $this->catalog->read('templates');
        $d['templates'] = $d['templates'] ?? [];
        return $d;
    }

    private function doTemplateSave(): never
    {
        $original = (string) ($_POST['original_id'] ?? '');
        $json = (string) ($_POST['json'] ?? '');
        if (!$this->catalog->writable('templates')) {
            $this->fail('public/data/templates.json is not writable.');
            $this->back('templates');
        }
        $decoded = json_decode($json, true);
        [$errors, $tpl] = $json === '' || $decoded === null
            ? [['The text is not valid JSON: ' . json_last_error_msg() . '.'], []]
            : $this->catalog->validateTemplate($decoded);
        $d = $this->templatesData();
        $ids = array_column($d['templates'], 'id');
        if (!$errors && $tpl['id'] !== $original && in_array($tpl['id'], $ids, true)) {
            $errors[] = 'Another template already uses the id "' . $tpl['id'] . '".';
        }
        if ($errors) {
            $_SESSION['tpl_draft'] = ['original' => $original, 'json' => mb_substr($json, 0, 30000)];
            $this->fail(implode(' ', $errors));
            $this->back('templates', ['edit' => $original ?: '_new']);
        }
        $idx = array_search($original, $ids, true);
        if ($original !== '' && $idx !== false) {
            $d['templates'][$idx] = $tpl;
        } else {
            $d['templates'][] = $tpl;
        }
        $this->catalog->write('templates', $d) ? $this->ok("Template \"{$tpl['name']}\" saved.") : $this->fail('Could not write templates.json.');
        $this->back('templates');
    }

    private function doTemplateDelete(): never
    {
        $d = $this->templatesData();
        $id = (string) ($_POST['id'] ?? '');
        if (count($d['templates']) <= 1) {
            $this->fail('Keep at least one template.');
            $this->back('templates');
        }
        $d['templates'] = array_values(array_filter($d['templates'], static fn ($t) => $t['id'] !== $id));
        $this->catalog->write('templates', $d) ? $this->ok("Template \"$id\" deleted. A backup was saved.") : $this->fail('Could not write templates.json.');
        $this->back('templates');
    }

    private function doTemplateMove(): never
    {
        $d = $this->templatesData();
        $i = array_search((string) ($_POST['id'] ?? ''), array_column($d['templates'], 'id'), true);
        $j = $i === false ? false : $i + (($_POST['dir'] ?? '') === 'up' ? -1 : 1);
        if ($i !== false && $j >= 0 && $j < count($d['templates'])) {
            [$d['templates'][$i], $d['templates'][$j]] = [$d['templates'][$j], $d['templates'][$i]];
            $this->catalog->write('templates', $d);
        }
        $this->back('templates');
    }

    private function doTemplateDuplicate(): never
    {
        $d = $this->templatesData();
        foreach ($d['templates'] as $t) {
            if ($t['id'] === ($_POST['id'] ?? '')) {
                $copy = $t;
                $n = 2;
                while (in_array($t['id'] . '-' . $n, array_column($d['templates'], 'id'), true)) {
                    $n++;
                }
                $copy['id'] = substr($t['id'], 0, 55) . '-' . $n;
                $copy['name'] = $t['name'] . ' (copy)';
                $d['templates'][] = $copy;
                $this->catalog->write('templates', $d) ? $this->ok('Template duplicated.') : $this->fail('Could not write templates.json.');
                $this->back('templates', ['edit' => $copy['id']]);
            }
        }
        $this->back('templates');
    }

    private function doRestore(): never
    {
        $name = (string) ($_POST['catalog'] ?? '');
        $page = $name === 'templates' ? 'templates' : 'technologies';
        if (!in_array($name, ['technologies', 'templates'], true)) {
            $this->back('dashboard');
        }
        $this->catalog->restore($name, (string) ($_POST['file'] ?? ''))
            ? $this->ok('Backup restored (the previous version was backed up too).')
            : $this->fail('Could not restore that backup.');
        $this->back($page);
    }

    private function doSettingsSave(): never
    {
        $storage = (string) Config::get('paths.storage');
        $data = SettingsStore::read($storage);
        $errors = [];
        $vals = [];
        foreach (array_keys(SettingsStore::EDITABLE) as $key) {
            $field = str_replace('.', '__', $key);
            [$ok, $v] = SettingsStore::validate($key, $_POST[$field] ?? null);
            if (!$ok) {
                $errors[] = "Invalid value for $key.";
                continue;
            }
            $vals[$key] = $v;
        }
        if (($vals['visitor.driver'] ?? '') === 'mysql' && !Database::isConfigured()) {
            $errors[] = 'MySQL is not configured in config.php, so the visitor driver cannot be set to mysql.';
        }
        if ($errors) {
            $this->fail(implode(' ', $errors));
            $this->back('settings');
        }
        foreach (['app.name', 'app.repo_url', 'app.url', 'visitor.driver', 'visitor.count_policy'] as $k) {
            SettingsStore::setPath($data, $k, $vals[$k]);
        }
        // Rate limits are stored as complete [max, window] pairs.
        $data['rate_limits']['github'] = [$vals['rate_limits.github.0'], $vals['rate_limits.github.1']];
        $data['rate_limits']['visitor'] = [$vals['rate_limits.visitor.0'], $vals['rate_limits.visitor.1']];
        SettingsStore::write($storage, $data) ? $this->ok('Settings saved.') : $this->fail('Could not write storage/admin/settings.json.');
        $this->back('settings');
    }

    private function doProvidersSave(): never
    {
        $storage = (string) Config::get('paths.storage');
        $data = SettingsStore::read($storage);
        $providers = [];
        $errors = [];
        foreach (SettingsStore::PROVIDERS as $k) {
            $v = trim((string) ($_POST['provider_' . $k] ?? ''));
            if (!SettingsStore::validProviderUrl($v)) {
                $errors[] = "\"$k\" must be an https:// URL or empty.";
            } elseif ($v !== '') {
                $providers[$k] = $v;
            }
        }
        if ($errors) {
            $this->fail(implode(' ', $errors));
            $this->back('settings');
        }
        $data['providers'] = $providers;
        SettingsStore::write($storage, $data) ? $this->ok('Default providers saved. New editor sessions use them; users can still override them.') : $this->fail('Could not save providers.');
        $this->back('settings');
    }

    private function doCacheClear(): never
    {
        $ns = (string) ($_POST['namespace'] ?? '');
        $n = (new CacheService())->clear($ns === 'all' ? '' : $ns);
        $this->ok("Removed $n cached file" . ($n === 1 ? '' : 's') . '.');
        $this->back('cache');
    }

    private function doLogsClear(): never
    {
        (new LogService())->clear() ? $this->ok('Log cleared.') : $this->fail('Could not clear the log.');
        $this->back('logs');
    }
}
