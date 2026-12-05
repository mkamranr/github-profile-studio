<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config;
use App\Helpers\Response;
use App\Middleware\RateLimiter;
use App\Repositories\FileProfileRepository;
use App\Repositories\MysqlProfileRepository;
use App\Repositories\ProfileRepository;
use App\Services\AiService;
use App\Services\Database;
use App\Services\GitHubException;
use App\Services\GitHubOAuth;
use App\Services\UserSession;

/**
 * Optional visitor features: GitHub sign-in (auth/*.php), session info,
 * contribution stats, cloud-saved profiles and AI suggestions.
 * Every endpoint answers 404 when its feature is disabled.
 */
final class AccountController
{
    private const MAX_STATE_BYTES = 256 * 1024;

    /* ------------------------------- auth ------------------------------- */

    public function signIn(): never
    {
        if (!GitHubOAuth::enabled()) {
            $this->notFound();
        }
        UserSession::start();
        $state = bin2hex(random_bytes(16));
        $_SESSION['oauth_state'] = $state;
        $_SESSION['oauth_return'] = $this->safeReturn($_GET['return'] ?? '');
        header('Location: ' . GitHubOAuth::authorizeUrl($state), true, 302);
        exit;
    }

    public function callback(): never
    {
        if (!GitHubOAuth::enabled()) {
            $this->notFound();
        }
        UserSession::start();
        $expected = (string) ($_SESSION['oauth_state'] ?? '');
        $return = (string) ($_SESSION['oauth_return'] ?? '');
        unset($_SESSION['oauth_state'], $_SESSION['oauth_return']);
        $state = (string) ($_GET['state'] ?? '');
        $code = (string) ($_GET['code'] ?? '');
        $editor = UserSession::cookiePath() . 'editor.php';
        $target = $return !== '' ? $return : $editor;

        if ($expected === '' || !hash_equals($expected, $state)) {
            $this->redirect($editor . '?signin=failed');
        }
        if (isset($_GET['error']) || !preg_match('/^[A-Za-z0-9_-]{4,100}$/', $code)) {
            $this->redirect($editor . '?signin=cancelled');
        }
        $token = GitHubOAuth::exchange($code);
        $user = $token ? GitHubOAuth::user($token) : null;
        if (!$token || !$user) {
            $this->redirect($editor . '?signin=failed');
        }
        UserSession::signIn($user, $token);
        $this->redirect($target . (str_contains($target, '?') ? '&' : '?') . 'signin=ok');
    }

    public function signOut(): never
    {
        Response::methodGuardBody(['POST'], 1024);
        UserSession::start();
        if (!UserSession::verifyCsrf() || !UserSession::sameOrigin()) {
            Response::error('csrf', 'Security check failed. Reload the page and try again.', 403);
        }
        UserSession::signOut();
        Response::ok(['signed_in' => false]);
    }

    /* --------------------------- session info --------------------------- */

    /** GET api/me.php — which optional features are on, who is signed in, and the CSRF token. */
    public function me(): never
    {
        Response::methodGuard();
        $features = [
            'oauth' => GitHubOAuth::enabled(),
            'accounts' => GitHubOAuth::enabled() && (bool) Config::get('accounts.enabled'),
            'ai' => AiService::enabled(),
            'ai_requires_sign_in' => AiService::enabled() && (bool) Config::get('ai.require_sign_in') && GitHubOAuth::enabled(),
        ];
        if (!UserSession::featuresEnabled()) {
            Response::ok(['signed_in' => false, 'user' => null, 'features' => $features, 'csrf' => '']);
        }
        UserSession::start();
        $u = UserSession::user();
        Response::ok([
            'signed_in' => $u !== null,
            'user' => $u ? ['login' => $u['login'], 'name' => $u['name'], 'avatar' => $u['avatar']] : null,
            'features' => $features,
            'csrf' => UserSession::csrf(),
        ]);
    }

    /** GET api/contributions.php — contribution stats for the signed-in user. */
    public function contributions(): never
    {
        Response::methodGuard();
        if (!GitHubOAuth::enabled()) {
            $this->notFound();
        }
        UserSession::start();
        $u = UserSession::user();
        $token = UserSession::token();
        if (!$u || !$token) {
            Response::error('signed_out', 'Sign in with GitHub to see contribution statistics.', 401);
        }
        $this->limit('profiles');
        try {
            Response::ok(GitHubOAuth::contributions($token, $u['login']));
        } catch (GitHubException $e) {
            Response::error($e->errorCode, $e->getMessage(), $e->httpStatus);
        }
    }

    /* -------------------------- saved profiles -------------------------- */

    /** GET list | GET ?id= one | POST save | POST {_method: DELETE} delete — api/profiles.php */
    public function profiles(): never
    {
        if (!GitHubOAuth::enabled() || !Config::get('accounts.enabled')) {
            $this->notFound();
        }
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if (!in_array($method, ['GET', 'POST'], true)) {
            Response::error('method_not_allowed', 'Method not allowed.', 405);
        }
        UserSession::start();
        $u = UserSession::user();
        if (!$u) {
            Response::error('signed_out', 'Sign in with GitHub to use saved profiles.', 401);
        }
        $this->limit('profiles');
        try {
            $repo = $this->repository();
        } catch (\Throwable $e) {
            error_log('[GPS] profiles storage: ' . $e->getMessage());
            Response::error('unavailable', 'Saved profiles are unavailable right now.', 503);
        }
        $uid = (int) $u['id'];

        if ($method === 'GET') {
            $id = (string) ($_GET['id'] ?? '');
            if ($id === '') {
                Response::ok(['items' => $repo->list($uid), 'limit' => (int) Config::get('accounts.max_profiles', 10)]);
            }
            if (!preg_match('/^[a-f0-9]{16}$/', $id) || !($p = $repo->get($uid, $id))) {
                Response::error('not_found', 'Saved profile not found.', 404);
            }
            Response::ok(['id' => $p['id'], 'name' => $p['name'], 'updated_at' => (string) $p['updated_at'], 'state' => json_decode($p['state'], true)]);
        }

        // POST: JSON body, CSRF header, same origin
        if (!UserSession::verifyCsrf() || !UserSession::sameOrigin()) {
            Response::error('csrf', 'Security check failed. Reload the page and try again.', 403);
        }
        $raw = (string) file_get_contents('php://input', false, null, 0, self::MAX_STATE_BYTES + 1024);
        if (strlen($raw) > self::MAX_STATE_BYTES) {
            Response::error('payload_too_large', 'This profile is too large to save.', 413);
        }
        $body = json_decode($raw, true);
        if (!is_array($body)) {
            Response::error('invalid_body', 'Invalid request.', 400);
        }
        if (($body['action'] ?? '') === 'delete') {
            $id = (string) ($body['id'] ?? '');
            Response::ok(['deleted' => preg_match('/^[a-f0-9]{16}$/', $id) === 1 && $repo->delete($uid, $id)]);
        }
        $name = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', (string) ($body['name'] ?? '')) ?? '');
        $name = mb_substr($name !== '' ? $name : 'My profile', 0, 80);
        $state = $body['state'] ?? null;
        if (!is_array($state) || !isset($state['sections'])) {
            Response::error('invalid_state', 'Nothing to save.', 400);
        }
        $id = isset($body['id']) && preg_match('/^[a-f0-9]{16}$/', (string) $body['id']) ? (string) $body['id'] : null;
        if ($id === null && $repo->count($uid) >= (int) Config::get('accounts.max_profiles', 10)) {
            Response::error('limit', 'You have reached the maximum number of saved profiles. Delete one first.', 409);
        }
        $json = (string) json_encode($state, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        Response::ok(['id' => $repo->save($uid, $id, $name, $json), 'name' => $name]);
    }

    /* ------------------------------- AI --------------------------------- */

    /** POST api/ai-suggest.php {field, context} */
    public function aiSuggest(): never
    {
        if (!AiService::enabled()) {
            $this->notFound();
        }
        Response::methodGuardBody(['POST'], 16 * 1024);
        UserSession::start();
        if (!UserSession::verifyCsrf() || !UserSession::sameOrigin()) {
            Response::error('csrf', 'Security check failed. Reload the page and try again.', 403);
        }
        if (Config::get('ai.require_sign_in') && GitHubOAuth::enabled() && !UserSession::user()) {
            Response::error('signed_out', 'Sign in with GitHub to use AI suggestions.', 401);
        }
        $this->limit('ai');
        $body = json_decode((string) file_get_contents('php://input'), true);
        $field = is_array($body) ? (string) ($body['field'] ?? '') : '';
        if (!in_array($field, AiService::FIELDS, true)) {
            Response::error('invalid_field', 'Unknown field.', 422);
        }
        if (!AiService::takeDailyQuota()) {
            Response::error('quota', 'AI suggestions have reached today\'s limit on this site. Please try again tomorrow.', 429);
        }
        try {
            $list = (new AiService())->suggest($field, is_array($body['context'] ?? null) ? $body['context'] : []);
        } catch (\Throwable $e) {
            Response::error('unavailable', $e instanceof \RuntimeException ? $e->getMessage() : 'AI suggestions are unavailable.', 502);
        }
        if (!$list) {
            Response::error('empty', 'No suggestions this time — try again.', 502);
        }
        Response::ok(['suggestions' => $list]);
    }

    /* ----------------------------- helpers ------------------------------ */

    private function repository(): ProfileRepository
    {
        return Config::get('accounts.driver') === 'mysql'
            ? new MysqlProfileRepository(Database::connection())
            : new FileProfileRepository(Config::get('paths.storage') . '/profiles');
    }

    private function limit(string $bucket): void
    {
        $l = new RateLimiter();
        $r = $l->hit($bucket);
        $l->sendHeaders($r, $bucket);
        if (!$r['allowed']) {
            Response::error('rate_limited', 'Too many requests. Please wait a moment.', 429);
        }
    }

    /** Only same-site relative paths are accepted as a post-sign-in destination. */
    private function safeReturn(mixed $value): string
    {
        $v = is_string($value) ? $value : '';
        return preg_match('#^/(?!/)[A-Za-z0-9/_.\-]*(\.php)?(\#[a-z]+)?$#', $v) ? $v : '';
    }

    private function redirect(string $to): never
    {
        header('Location: ' . $to, true, 303);
        exit;
    }

    private function notFound(): never
    {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        exit('Not found');
    }
}
