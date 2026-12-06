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
    private const RAW_HOST = 'raw.githubusercontent.com';

    /**
     * Dependency and build files read by scan(), in priority order. Only these
     * names are ever fetched, and only from the repository's root.
     */
    public const MANIFESTS = [
        'package.json', 'requirements.txt', 'pyproject.toml', 'Pipfile', 'environment.yml', 'composer.json', 'go.mod',
        'Cargo.toml', 'Gemfile', 'pubspec.yaml', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'mix.exs', 'deno.json',
        'docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml', 'Dockerfile',
    ];
    private const MAX_MANIFESTS_PER_REPO = 6;
    private const MAX_MANIFEST_BYTES = 65536;

    /**
     * @param \Closure|null $transport Test seam: fn(string $url, array $headers): array{status:int, body:string, headers:array}
     */
    public function __construct(private CacheService $cache = new CacheService(), private ?\Closure $transport = null)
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
     * Reads what a user's public repositories are built with, for the editor's
     * "Auto-detect from GitHub". Lists the root of the most recently pushed
     * original repositories (one API call each) and fetches only known
     * dependency files from raw.githubusercontent.com, which does not count
     * against the REST API limit. Detection itself happens in the browser.
     *
     * @return array{username: string, scanned: int, eligible: int, partial: bool, repos: array}
     */
    public function scan(string $username): array
    {
        $ttl = (int) Config::get('github.cache_ttl.scan', 21600);
        $cached = $this->cache->get('github/scan', strtolower($username));
        if (is_array($cached)) {
            return $cached + ['_cache' => 'hit'];
        }
        $hasToken = (string) Config::get('github.token', '') !== '';
        $max = (int) Config::get($hasToken ? 'github.scan.max_repos_with_token' : 'github.scan.max_repos', $hasToken ? 30 : 12);
        $max = max(1, min(60, $max));

        $all = $this->repositories($username, 1, 100, 'pushed')['items'];
        $eligible = self::eligibleRepos($all, $username);
        $u = rawurlencode($username);
        $repos = [];
        $wanted = [];
        $partial = false;
        foreach ($eligible as $i => $r) {
            $entry = [
                'name' => $r['name'], 'description' => $r['description'], 'url' => $r['url'], 'homepage' => $r['homepage'],
                'language' => $r['language'], 'topics' => $r['topics'], 'stars' => $r['stars'], 'forks' => $r['forks'],
                'pushed_at' => $r['updated_at'], 'scanned' => false, 'files' => [], 'manifests' => [],
            ];
            if ($i < $max && !$partial) {
                try {
                    $list = $this->request('/repos/' . $u . '/' . rawurlencode($r['name']) . '/contents/', 'github/contents', strtolower($r['full_name'] ?: $username . '/' . $r['name']), $ttl);
                    $entry['scanned'] = true;
                    $taken = 0;
                    foreach (is_array($list['body']) ? array_slice($list['body'], 0, 400) : [] as $f) {
                        if (!is_array($f) || !isset($f['name']) || !is_string($f['name'])) {
                            continue;
                        }
                        $isDir = ($f['type'] ?? '') === 'dir';
                        $entry['files'][] = $f['name'] . ($isDir ? '/' : '');
                        if (!$isDir && in_array($f['name'], self::MANIFESTS, true) && (int) ($f['size'] ?? 0) <= 512 * 1024 && $taken < self::MAX_MANIFESTS_PER_REPO) {
                            $branch = $r['default_branch'] !== '' ? $r['default_branch'] : 'HEAD';
                            $wanted[] = [count($repos), $f['name'], 'https://' . self::RAW_HOST . '/' . $u . '/' . rawurlencode($r['name']) . '/' . rawurlencode($branch) . '/' . rawurlencode($f['name'])];
                            $taken++;
                        }
                    }
                } catch (GitHubException $e) {
                    if ($e->errorCode === 'rate_limited') {
                        $partial = true; // keep what we have; the browser falls back to languages and topics for the rest
                    }
                    // An empty or unreadable repository is simply skipped.
                }
            }
            $repos[] = $entry;
        }

        $bodies = $this->fetchRaw(array_column($wanted, 2));
        foreach ($wanted as $k => [$idx, $name]) {
            if (isset($bodies[$k])) {
                $repos[$idx]['manifests'][$name] = mb_strcut($bodies[$k], 0, self::MAX_MANIFEST_BYTES, 'UTF-8');
            }
        }

        $result = [
            'username' => $username,
            'scanned'  => count(array_filter($repos, static fn ($r) => $r['scanned'])),
            'eligible' => count($repos),
            'partial'  => $partial,
            'repos'    => $repos,
        ];
        $this->cache->set('github/scan', strtolower($username), $result, $partial ? min($ttl, 600) : $ttl);
        return $result + ['_cache' => 'miss'];
    }

    /**
     * Original, active repositories, most recently pushed first. Forks, archived
     * repositories and the profile repository (named like the user) are left out.
     * @return list<array>
     */
    public static function eligibleRepos(array $repos, string $username): array
    {
        $list = array_values(array_filter($repos, static fn ($r) => !$r['fork'] && !$r['archived'] && strcasecmp($r['name'], $username) !== 0));
        usort($list, static fn ($a, $b) => strcmp($b['updated_at'], $a['updated_at']));
        return $list;
    }

    /**
     * Fetches files from raw.githubusercontent.com in parallel. Missing files and
     * errors are left out of the result.
     * @param list<string> $urls
     * @return array<int, string>
     */
    private function fetchRaw(array $urls): array
    {
        $out = [];
        $headers = ['User-Agent: ' . Config::get('github.user_agent', 'GitHubProfileStudio/1.0')];
        foreach ($urls as $k => $url) {
            if (parse_url($url, PHP_URL_SCHEME) !== 'https' || parse_url($url, PHP_URL_HOST) !== self::RAW_HOST) {
                unset($urls[$k]);
            }
        }
        if (!$urls) {
            return [];
        }
        if ($this->transport) {
            foreach ($urls as $k => $url) {
                $res = ($this->transport)($url, $headers);
                if ($res['status'] === 200) {
                    $out[$k] = (string) $res['body'];
                }
            }
            return $out;
        }
        if (!function_exists('curl_multi_init')) {
            return [];
        }
        $mh = curl_multi_init();
        $handles = [];
        foreach ($urls as $k => $url) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HTTPHEADER     => $headers,
                CURLOPT_TIMEOUT        => 6,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
                CURLOPT_MAXFILESIZE    => 512 * 1024,
            ]);
            curl_multi_add_handle($mh, $ch);
            $handles[$k] = $ch;
        }
        $deadline = microtime(true) + 12;
        do {
            $status = curl_multi_exec($mh, $running);
            if ($running) {
                curl_multi_select($mh, 0.5);
            }
        } while ($running && $status === CURLM_OK && microtime(true) < $deadline);
        foreach ($handles as $k => $ch) {
            if ((int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE) === 200) {
                $body = curl_multi_getcontent($ch);
                if (is_string($body)) {
                    $out[$k] = $body;
                }
            }
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);
        }
        curl_multi_close($mh);
        return $out;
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
        if ($this->transport) {
            return ($this->transport)($url, $headers);
        }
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
            'default_branch' => (string) ($r['default_branch'] ?? ''),
        ];
    }
}
