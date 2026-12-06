<?php
/**
 * Default configuration. User overrides live in config/config.php
 * (copied from config.example.php) and are merged on top of these values.
 */
return [
    'app' => [
        'name'     => 'GitHub Profile Studio',
        'url'      => '',
        'env'      => 'production',
        'repo_url' => 'https://github.com/your-org/github-profile-studio',
        'timezone' => 'UTC',
        'version'  => '1.0.0',
    ],
    'github' => [
        'api_base'   => 'https://api.github.com',
        'user_agent' => 'GitHubProfileStudio/1.0',
        'token'      => '',
        'timeout'    => 8,
        'cache_ttl'  => ['profile' => 900, 'repositories' => 900, 'statistics' => 1800, 'scan' => 21600],
        // Auto-detect from GitHub: how many recently pushed repositories to read (one API call each).
        'scan'       => ['max_repos' => 12, 'max_repos_with_token' => 30],
    ],
    'visitor' => [
        'driver'       => 'file',
        'count_policy' => 'every_request',
        'hash_salt'    => '',
    ],
    'database' => require __DIR__ . '/database.php',
    'rate_limits' => [
        'github'  => [30, 60],
        'scan'    => [10, 600],
        'visitor' => [120, 60],
        'admin_login' => [5, 900],
        'ai'          => [10, 600],
        'profiles'    => [60, 60],
    ],
    // Optional features — all disabled by default.
    'github_oauth' => [
        'enabled'       => false,
        'client_id'     => '',
        'client_secret' => '',
    ],
    'accounts' => [
        'enabled'      => false,
        'driver'       => 'file',   // 'file' or 'mysql'
        'max_profiles' => 10,
    ],
    'ai' => [
        'enabled'          => false,
        'base_url'         => '',   // any OpenAI-compatible API, e.g. http://localhost:11434/v1 (Ollama)
        'api_key'          => '',
        'model'            => '',
        'timeout'          => 25,
        'daily_limit'      => 300,  // total suggestions per day for the whole site
        'require_sign_in'  => false,
    ],
    // Server-wide default provider URLs for the editor (set from the admin panel).
    'providers' => [],
    'admin' => [
        'enabled'         => false,
        'username'        => 'admin',
        'password_hash'   => '',
        'session_minutes' => 30,
        'allowed_ips'     => [],
    ],
    'paths' => [
        'storage' => BASE_PATH . '/storage',
        'cache'   => BASE_PATH . '/storage/cache',
        'logs'    => BASE_PATH . '/storage/logs',
        'counters'=> BASE_PATH . '/storage/counters',
        'backups' => BASE_PATH . '/storage/backups',
        'public'  => BASE_PATH . '/public',
    ],
];
