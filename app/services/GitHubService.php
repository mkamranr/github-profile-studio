<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use RuntimeException;

/**
 * Talks to the GitHub REST API (public, unauthenticated by default).
 * Only the configured GitHub API host is ever contacted, and only for paths
 * this class builds itself, so it cannot be used as a generic URL fetcher.
 */
final class GitHubService
{
    private const ALLOWED_HOSTS = ['api.github.com'];

    public function __construct(private CacheService $cache = new CacheService())
    {
    }

    /** @return array normalised profile */
    public function profile(string $username): array
    {
        $ttl = (int) Config::get('github.cache_ttl.profile', 900);
        $raw = $this->request('/users/' . rawurlencode($username), 'github/profile', $username, $ttl);
        return self::normalizeProfile($raw['body']) + ['_cache' => $raw['cache']];
    }

    /** @return array{items: array, page: int, per_page: int, has_more: bool, cache: string} */
    public function repositories(string $username, int $page = 1, int $perPage = 100, string $sort = 'updated'): array
    {
        $ttl = (int) Config::get('github.cache_ttl.repositories', 900);
        $path = '/users/' . rawurlencode($username) . '/repos?' . http_build_query([
            'per_page' => $perPage, 'page' => $page, 'sort' => $sort, 'type' => 'owner',
        ]);
        $raw = $this->request($path, 'github/repositories', "$username|$page|$perPage|$sort", $ttl);
        $items = array_map([self::class, 'normalizeRepo'], is_array($raw['body']) ? $raw['body'] : []);
        return [
            'items'    => $items,
            'page'     => $page,
            'per_page' => $perPage,
            'has_more' => count($items) === $perPage,
            'cache'    => $raw['cache'],
        ];
    }

    /**
     * The user's profile README (repository named like the user), as Markdown.
     * @return array{markdown: string, size: int, url: string, cache: string}
     */
    public function profileReadme(string $username): array
    {
        $ttl = (int) Config::get('github.cache_ttl.profile', 900);
        $u = rawurlencode($username);
        try {
            $raw = $this->request("/repos/$u/$u/readme", 'github/readme', $username, $ttl);
        } catch (GitHubException $e) {
            if ($e->errorCode === 'not_found') {
                throw new GitHubException('not_found', "No profile README found. GitHub shows one only from a public repository named \"$username\".", 404);
            }
            throw $e;
        }
        $body = $raw['body'];
        $content = (string) ($body['content'] ?? '');
        $md = ($body['encoding'] ?? '') === 'base64' ? base64_decode(str_replace(["\n", "\r"], '', $content), true) : $content;
        if (!is_string($md)) {
            throw new GitHubException('unavailable', 'GitHub returned an unreadable README.', 502);
        }
        $md = mb_substr($md, 0, 200 * 1024);
        return ['markdown' => $md, 'size' => strlen($md), 'url' => (string) ($body['html_url'] ?? ''), 'cache' => $raw['cache']];
    }

    /**
     * Aggregates simple numbers from public repositories (up to 300 repos).
     * These are NOT the same as GitHub's contribution statistics: private work,
     * commits and contributions to other people's repositories are not visible here.
     */
    public function statistics(string $username): array
    {
        $ttl = (int) Config::get('github.cache_ttl.statistics', 1800);
        $cached = $this->cache->get('statistics', $username);
        if (is_array($cached)) {
            return $cached + ['_cache' => 'hit'];
        }
        $repos = [];
        for ($page = 1; $page <= 3; $page++) {
            $batch = $this->repositories($username, $page, 100, 'updated');
            $repos = array_merge($repos, $batch['items']);
            if (!$batch['has_more']) {
                break;
            }
        }
        $own = array_filter($repos, static fn ($r) => !$r['fork']);
        $languages = [];
        foreach ($own as $r) {
            if ($r['language']) {
                $languages[$r['language']] = ($languages[$r['language']] ?? 0) + 1;
            }
        }
        arsort($languages);
        $topRepos = $own;
        usort($topRepos, static fn ($a, $b) => $b['stars'] <=> $a['stars']);
        $stats = [
            'repositories_counted' => count($repos),
            'original_repositories'=> count($own),
            'forked_repositories'  => count($repos) - count($own),
            'total_stars'          => array_sum(array_column($own, 'stars')),
            'total_forks'          => array_sum(array_column($own, 'forks')),
            'languages_by_repo'    => $languages,
            'top_repositories'     => array_slice(array_map(static fn ($r) => [
                'name' => $r['name'], 'stars' => $r['stars'], 'language' => $r['language'], 'url' => $r['url'],
            ], $topRepos), 0, 6),
            'note' => 'Computed from public, non-forked repositories only.',
        ];
        $this->cache->set('statistics', $username, $stats, $ttl);
        return $stats + ['_cache' => 'miss'];
    }

    /**
     * Performs a cached GET with ETag revalidation.
     * @return array{body: mixed, cache: string}
     */
    private function request(string $path, string $ns, string $key, int $ttl): array
    {
        $entry = $this->cache->getEntry($ns, $key);
        if ($entry && !$entry['expired']) {
            return ['body' => $entry['value'], 'cache' => 'hit'];
        }

        $base = rtrim((string) Config::get('github.api_base', 'https://api.github.com'), '/');
        $url = $base . $path;
        $host = parse_url($url, PHP_URL_HOST);
        if (parse_url($url, PHP_URL_SCHEME) !== 'https' || !in_array($host, self::ALLOWED_HOSTS, true)) {
            throw new RuntimeException('GitHub API host is not allowed.');
        }

        $headers = [
            'Accept: application/vnd.github+json',
            'X-GitHub-Api-Version: 2022-11-28',
            'User-Agent: ' . Config::get('github.user_agent', 'GitHubProfileStudio/1.0'),
        ];
        $token = (string) Config::get('github.token', '');
        if ($token !== '') {
            $headers[] = 'Authorization: Bearer ' . $token;
        }
        if ($entry && !empty($entry['meta']['etag'])) {
            $headers[] = 'If-None-Match: ' . $entry['meta']['etag'];
        }

        $res = $this->http($url, $headers);

        if ($res['status'] === 304 && $entry) {
            $this->cache->set($ns, $key, $entry['value'], $ttl, $entry['meta']);
            return ['body' => $entry['value'], 'cache' => 'revalidated'];
        }
        if ($res['status'] === 200) {
            $body = json_decode($res['body'], true);
            if (!is_array($body)) {
                throw new GitHubException('unavailable', 'GitHub returned an unexpected response.', 502);
            }
            $this->cache->set($ns, $key, $body, $ttl, ['etag' => $res['headers']['etag'] ?? null]);
            return ['body' => $body, 'cache' => 'miss'];
        }

        // On failure, serve stale data if we have any rather than erroring.
        if ($entry && in_array($res['status'], [0, 403, 429, 500, 502, 503, 504], true)) {
            return ['body' => $entry['value'], 'cache' => 'stale'];
        }

        throw match (true) {
            $res['status'] === 404 => new GitHubException('not_found', 'GitHub user not found.', 404),
            in_array($res['status'], [403, 429], true) && ($res['headers']['x-ratelimit-remaining'] ?? '') === '0'
                => new GitHubException('rate_limited', 'GitHub API rate limit reached. Please try again later.', 429, (int) ($res['headers']['x-ratelimit-reset'] ?? 0)),
            $res['status'] === 0 => new GitHubException('network', 'Could not reach GitHub. Please try again.', 502),
            default => new GitHubException('unavailable', 'GitHub API is currently unavailable.', 502),
        };
    }

    /** @return array{status: int, body: string, headers: array<string,string>} */
    private function http(string $url, array $headers): array
    {
        if (!function_exists('curl_init')) {
            throw new RuntimeException('The PHP cURL extension is required.');
        }
        $responseHeaders = [];
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_TIMEOUT        => (int) Config::get('github.timeout', 8),
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_FOLLOWLOCATION => false,           // never follow redirects off the allowed host
            CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
            CURLOPT_MAXFILESIZE    => 5 * 1024 * 1024,
            CURLOPT_HEADERFUNCTION => static function ($ch, string $line) use (&$responseHeaders): int {
                $parts = explode(':', $line, 2);
                if (count($parts) === 2) {
                    $responseHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                }
                return strlen($line);
            },
        ]);
        $body = curl_exec($ch);
        $status = $body === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($body === false) {
            error_log('[GPS] GitHub request failed: ' . curl_error($ch));
        }
        curl_close($ch);
        return ['status' => $status, 'body' => (string) $body, 'headers' => $responseHeaders];
    }

    public static function normalizeProfile(array $u): array
    {
        $blog = (string) ($u['blog'] ?? '');
        if ($blog !== '' && !preg_match('#^https?://#i', $blog)) {
            $blog = 'https://' . $blog;
        }
        return [
            'username'         => (string) ($u['login'] ?? ''),
            'name'             => (string) ($u['name'] ?? ''),
            'avatar'           => (string) ($u['avatar_url'] ?? ''),
            'bio'              => (string) ($u['bio'] ?? ''),
            'company'          => (string) ($u['company'] ?? ''),
            'location'         => (string) ($u['location'] ?? ''),
            'blog'             => filter_var($blog, FILTER_VALIDATE_URL) ? $blog : '',
            'email'            => (string) ($u['email'] ?? ''),
            'twitter_username' => (string) ($u['twitter_username'] ?? ''),
            'public_repos'     => (int) ($u['public_repos'] ?? 0),
            'public_gists'     => (int) ($u['public_gists'] ?? 0),
            'followers'        => (int) ($u['followers'] ?? 0),
            'following'        => (int) ($u['following'] ?? 0),
            'hireable'         => (bool) ($u['hireable'] ?? false),
            'created_at'       => (string) ($u['created_at'] ?? ''),
            'html_url'         => (string) ($u['html_url'] ?? ''),
        ];
    }

    public static function normalizeRepo(array $r): array
    {
        return [
            'name'        => (string) ($r['name'] ?? ''),
            'full_name'   => (string) ($r['full_name'] ?? ''),
            'description' => (string) ($r['description'] ?? ''),
            'url'         => (string) ($r['html_url'] ?? ''),
            'homepage'    => (string) ($r['homepage'] ?? ''),
            'language'    => (string) ($r['language'] ?? ''),
            'stars'       => (int) ($r['stargazers_count'] ?? 0),
            'forks'       => (int) ($r['forks_count'] ?? 0),
            'fork'        => (bool) ($r['fork'] ?? false),
            'archived'    => (bool) ($r['archived'] ?? false),
            'topics'      => array_values(array_filter((array) ($r['topics'] ?? []), 'is_string')),
            'updated_at'  => (string) ($r['pushed_at'] ?? $r['updated_at'] ?? ''),
        ];
    }
}
