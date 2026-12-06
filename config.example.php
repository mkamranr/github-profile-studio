<?php
/**
 * GitHub Profile Studio — configuration.
 *
 * Copy this file to  config/config.php  (outside the public web root) and edit.
 * Every key is optional: anything you leave out falls back to the defaults in
 * app/config/app.php, so the app runs with no config file at all.
 */
return [
    'app' => [
        'name'     => 'GitHub Profile Studio',
        // Public base URL, used to build visitor-counter URLs in generated READMEs.
        // Leave empty to detect it from the request.
        'url'      => '',
        'env'      => 'production',          // 'production' hides errors, 'development' shows them
        'repo_url' => 'https://github.com/your-org/github-profile-studio',
        'timezone' => 'UTC',
    ],

    'github' => [
        'api_base'   => 'https://api.github.com', // only GitHub API hosts are ever contacted
        'user_agent' => 'GitHubProfileStudio/1.0',
        // Optional server-side token to raise the API rate limit (60 -> 5000 req/h).
        // Never sent to browsers. Leave empty for unauthenticated access.
        'token'      => '',
        'timeout'    => 8,
        'cache_ttl'  => ['profile' => 900, 'repositories' => 900, 'statistics' => 1800, 'scan' => 21600],
        // Auto-detect from GitHub: how many recently pushed repositories to read (one API call each).
        'scan'       => ['max_repos' => 12, 'max_repos_with_token' => 30],
    ],

    'visitor' => [
        // 'file'  : counts stored in storage/counters (no database needed)
        // 'mysql' : counts stored in MySQL/MariaDB (configure 'database' below)
        // 'disabled'
        'driver'       => 'file',
        // 'every_request' counts each image request.
        // 'daily_unique'  counts one view per visitor hash per day. Note: GitHub proxies
        //                 README images through its own servers, so on GitHub most
        //                 requests share a few IPs and daily_unique will undercount.
        'count_policy' => 'every_request',
        // Random secret used to salt visitor hashes. CHANGE THIS when using daily_unique.
        'hash_salt'    => 'change-me-to-a-long-random-string',
    ],

    'database' => [
        'host'     => 'localhost',
        'port'     => 3306,
        'name'     => 'github_profile_studio',
        'user'     => '',
        'password' => '',
        'charset'  => 'utf8mb4',
    ],

    'admin' => [
        // The admin panel (/admin/) is off by default and returns 404 while disabled.
        'enabled'         => false,
        'username'        => 'admin',
        // Generate a hash at /admin/login.php?setup=1 (while enabled) or with:
        //   php -r "echo password_hash('your-long-password', PASSWORD_DEFAULT), PHP_EOL;"
        'password_hash'   => '',
        'session_minutes' => 30,   // idle timeout
        // Optional: only allow these client IPs (exact match). Empty = any IP.
        'allowed_ips'     => [],
    ],

    // ---- Optional features (all off by default) ---------------------------

    // "Sign in with GitHub": richer contribution stats and cloud-saved profiles.
    // Create a free OAuth app at https://github.com/settings/developers with the
    // callback URL  https://YOUR-DOMAIN/auth/callback.php
    // Only the read:user scope is requested; the token never leaves the server.
    'github_oauth' => [
        'enabled'       => false,
        'client_id'     => '',
        'client_secret' => '',
    ],

    // Save profiles to the server (requires GitHub sign-in).
    'accounts' => [
        'enabled'      => false,
        'driver'       => 'file',   // 'file' (storage/profiles) or 'mysql' (see database/schema.sql)
        'max_profiles' => 10,       // per user
    ],

    // AI writing suggestions through any OpenAI-compatible API. Free options:
    // a local Ollama (base_url http://localhost:11434/v1, model e.g. "llama3.1"),
    // or any provider you choose. Nothing is sent anywhere unless you enable this.
    'ai' => [
        'enabled'         => false,
        'base_url'        => '',
        'api_key'         => '',
        'model'           => '',
        'timeout'         => 25,
        'daily_limit'     => 300,   // site-wide cap per day
        'require_sign_in' => false, // true = only signed-in users can request suggestions
    ],

    'rate_limits' => [
        // [max requests, window in seconds] per client
        'github'  => [30, 60],
        'scan'    => [10, 600],   // Auto-detect scans
        'visitor' => [120, 60],
        'admin_login' => [5, 900],
        'ai'          => [10, 600],
        'profiles'    => [60, 60],
    ],
];
