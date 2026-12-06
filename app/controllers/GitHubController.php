<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Validator;
use App\Middleware\RateLimiter;
use App\Services\GitHubException;
use App\Services\GitHubService;

/** JSON proxy for public GitHub data. Accepts a username, never a URL. */
final class GitHubController
{
    public function __construct(
        private GitHubService $github = new GitHubService(),
        private RateLimiter $limiter = new RateLimiter(),
    ) {
    }

    public function profile(): never
    {
        $username = $this->guard();
        try {
            $data = $this->github->profile($username);
            $cache = $data['_cache'];
            unset($data['_cache']);
            Response::ok($data, 300, ['cache' => $cache]);
        } catch (GitHubException $e) {
            $this->fail($e);
        }
    }

    public function repositories(): never
    {
        $username = $this->guard();
        $page = Validator::int($_GET['page'] ?? '1', 1, 10, 1);
        $perPage = Validator::int($_GET['per_page'] ?? '100', 1, 100, 100);
        $sort = Validator::enum($_GET['sort'] ?? 'updated', ['updated', 'pushed', 'created', 'full_name'], 'updated');
        try {
            $r = $this->github->repositories($username, $page, $perPage, $sort);
            $items = $r['items'];
            // Optional client-side convenience: sort by stars after fetching.
            if (($_GET['order'] ?? '') === 'stars') {
                usort($items, static fn ($a, $b) => $b['stars'] <=> $a['stars']);
            }
            Response::ok(['items' => $items], 300, [
                'page' => $r['page'], 'per_page' => $r['per_page'], 'has_more' => $r['has_more'], 'cache' => $r['cache'],
            ]);
        } catch (GitHubException $e) {
            $this->fail($e);
        }
    }

    public function readme(): never
    {
        $username = $this->guard();
        try {
            $data = $this->github->profileReadme($username);
            $cache = $data['cache'];
            unset($data['cache']);
            Response::ok($data, 300, ['cache' => $cache]);
        } catch (GitHubException $e) {
            $this->fail($e);
        }
    }

    public function statistics(): never
    {
        $username = $this->guard();
        try {
            $data = $this->github->statistics($username);
            $cache = $data['_cache'];
            unset($data['_cache']);
            Response::ok($data, 600, ['cache' => $cache]);
        } catch (GitHubException $e) {
            $this->fail($e);
        }
    }

    /** What the user's public repositories are built with (see GitHubService::scan). */
    public function scan(): never
    {
        $username = $this->guard('scan');
        try {
            $data = $this->github->scan($username);
            $cache = $data['_cache'];
            unset($data['_cache']);
            Response::ok($data, 600, ['cache' => $cache]);
        } catch (GitHubException $e) {
            $this->fail($e);
        }
    }

    private function guard(string $bucket = 'github'): string
    {
        Response::methodGuard();
        $rl = $this->limiter->hit($bucket);
        $this->limiter->sendHeaders($rl, $bucket);
        if (!$rl['allowed']) {
            Response::error('rate_limited', 'Too many requests. Please wait a minute and try again.', 429);
        }
        $username = Validator::githubUsername($_GET['username'] ?? null);
        if ($username === null) {
            Response::error('invalid_username', 'Please enter a valid GitHub username.', 422);
        }
        return $username;
    }

    private function fail(GitHubException $e): never
    {
        $extra = $e->resetAt ? ['reset_at' => $e->resetAt] : [];
        Response::error($e->errorCode, $e->getMessage(), $e->httpStatus, $extra);
    }
}
