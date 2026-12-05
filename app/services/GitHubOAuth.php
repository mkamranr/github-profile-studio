<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Helpers\Http;
use App\Helpers\Security;

/**
 * Optional "Sign in with GitHub" (OAuth web flow, read:user scope only) and
 * contribution statistics from GitHub's GraphQL API for the signed-in user.
 */
final class GitHubOAuth
{
    public static function enabled(): bool
    {
        return (bool) Config::get('github_oauth.enabled') && Config::get('github_oauth.client_id') && Config::get('github_oauth.client_secret');
    }

    /** GitHub hosts. Overridable ONLY in development, for automated tests against a local mock. */
    private static function webBase(): string
    {
        $t = getenv('GPS_TEST_GITHUB_WEB');
        return Config::get('app.env') === 'development' && $t ? rtrim($t, '/') : 'https://github.com';
    }

    private static function apiBase(): string
    {
        $t = getenv('GPS_TEST_GITHUB_API');
        return Config::get('app.env') === 'development' && $t ? rtrim($t, '/') : 'https://api.github.com';
    }

    private static function schemes(): array
    {
        return Config::get('app.env') === 'development' && getenv('GPS_TEST_GITHUB_API') ? ['https', 'http'] : ['https'];
    }

    public static function callbackUrl(): string
    {
        return Security::baseUrl() . '/auth/callback.php';
    }

    public static function authorizeUrl(string $state): string
    {
        return self::webBase() . '/login/oauth/authorize?' . http_build_query([
            'client_id'    => Config::get('github_oauth.client_id'),
            'redirect_uri' => self::callbackUrl(),
            'scope'        => 'read:user',
            'state'        => $state,
            'allow_signup' => 'true',
        ]);
    }

    /** Exchanges the one-time code for an access token. */
    public static function exchange(string $code): ?string
    {
        $res = Http::request('POST', self::webBase() . '/login/oauth/access_token', [
            'Accept' => 'application/json',
            'Content-Type' => 'application/x-www-form-urlencoded',
            'User-Agent' => (string) Config::get('github.user_agent'),
        ], http_build_query([
            'client_id' => Config::get('github_oauth.client_id'),
            'client_secret' => Config::get('github_oauth.client_secret'),
            'code' => $code,
            'redirect_uri' => self::callbackUrl(),
        ]), 10, self::schemes());
        $token = $res['json']['access_token'] ?? null;
        return is_string($token) && $token !== '' ? $token : null;
    }

    public static function user(string $token): ?array
    {
        $res = Http::request('GET', self::apiBase() . '/user', self::headers($token), null, 10, self::schemes());
        $u = $res['json'];
        if ($res['status'] !== 200 || !is_array($u) || empty($u['id'])) {
            return null;
        }
        return [
            'id' => (int) $u['id'],
            'login' => (string) ($u['login'] ?? ''),
            'name' => (string) ($u['name'] ?? ''),
            'avatar' => (string) ($u['avatar_url'] ?? ''),
        ];
    }

    /**
     * Contribution statistics for the last year (includes private contribution
     * counts only if the user enabled that on their GitHub profile).
     */
    public static function contributions(string $token, string $login, CacheService $cache = new CacheService()): array
    {
        $cached = $cache->get('contributions', $login);
        if (is_array($cached)) {
            return $cached;
        }
        $query = 'query($login:String!){user(login:$login){contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions restrictedContributionsCount contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}} repositoriesContributedTo(contributionTypes:[COMMIT,PULL_REQUEST,ISSUE]){totalCount} followers{totalCount}}}';
        $res = Http::request('POST', self::apiBase() . '/graphql', self::headers($token) + ['Content-Type' => 'application/json'],
            (string) json_encode(['query' => $query, 'variables' => ['login' => $login]]), 15, self::schemes());
        $u = $res['json']['data']['user'] ?? null;
        if ($res['status'] !== 200 || !is_array($u)) {
            throw new GitHubException('unavailable', 'GitHub contribution data is unavailable right now.', 502);
        }
        $c = $u['contributionsCollection'];
        $days = [];
        foreach ($c['contributionCalendar']['weeks'] ?? [] as $w) {
            foreach ($w['contributionDays'] ?? [] as $d) {
                $days[(string) $d['date']] = (int) $d['contributionCount'];
            }
        }
        ksort($days);
        [$current, $longest] = self::streaks($days);
        $best = $days ? max($days) : 0;
        $data = [
            'total_contributions' => (int) ($c['contributionCalendar']['totalContributions'] ?? 0),
            'commits' => (int) $c['totalCommitContributions'],
            'pull_requests' => (int) $c['totalPullRequestContributions'],
            'issues' => (int) $c['totalIssueContributions'],
            'reviews' => (int) $c['totalPullRequestReviewContributions'],
            'private_contributions' => (int) $c['restrictedContributionsCount'],
            'repositories_contributed_to' => (int) ($u['repositoriesContributedTo']['totalCount'] ?? 0),
            'followers' => (int) ($u['followers']['totalCount'] ?? 0),
            'current_streak' => $current,
            'longest_streak' => $longest,
            'best_day' => $best,
            'active_days' => count(array_filter($days)),
            'period' => $days ? [array_key_first($days), array_key_last($days)] : null,
        ];
        $cache->set('contributions', $login, $data, 3600);
        return $data;
    }

    /**
     * @param array<string,int> $days date => count, ascending
     * @return array{0: int, 1: int} [current streak, longest streak]
     */
    public static function streaks(array $days): array
    {
        $longest = 0;
        $run = 0;
        foreach ($days as $count) {
            $run = $count > 0 ? $run + 1 : 0;
            $longest = max($longest, $run);
        }
        // Current streak counts back from today; an empty "today" does not break it yet.
        $current = 0;
        $values = array_values($days);
        for ($i = count($values) - 1; $i >= 0; $i--) {
            if ($values[$i] > 0) {
                $current++;
            } elseif ($i === count($values) - 1) {
                continue;
            } else {
                break;
            }
        }
        return [$current, $longest];
    }

    private static function headers(string $token): array
    {
        return [
            'Authorization' => 'Bearer ' . $token,
            'Accept' => 'application/vnd.github+json',
            'User-Agent' => (string) Config::get('github.user_agent'),
            'X-GitHub-Api-Version' => '2022-11-28',
        ];
    }
}
