-- GitHub Profile Studio — optional MySQL 8 / MariaDB schema.
-- Only needed when config 'visitor.driver' is 'mysql'. The README editor never uses the database.

CREATE TABLE IF NOT EXISTS visitor_counters (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username     VARCHAR(100)    NOT NULL,
    total_views  BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at   DATETIME        NOT NULL,
    updated_at   DATETIME        NOT NULL,
    UNIQUE KEY uq_visitor_counters_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional: one row per salted visitor hash per day, used only for the
-- 'daily_unique' counting policy. No raw IP addresses are stored.
-- Purge old rows regularly (e.g. a cPanel cron: DELETE ... WHERE visit_date < CURRENT_DATE - INTERVAL 2 DAY).
CREATE TABLE IF NOT EXISTS visitor_events (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(100)    NOT NULL,
    visitor_hash  VARCHAR(128)    NOT NULL,
    visit_date    DATE            NOT NULL,
    created_at    DATETIME        NOT NULL,
    UNIQUE KEY uq_visitor_events_daily (username, visit_date, visitor_hash),
    KEY idx_visitor_events_user_date (username, visit_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional: cloud-saved profiles (config 'accounts.driver' = 'mysql').
CREATE TABLE IF NOT EXISTS saved_profiles (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    public_id   CHAR(16)        NOT NULL,
    github_id   BIGINT UNSIGNED NOT NULL,
    name        VARCHAR(80)     NOT NULL,
    state       MEDIUMTEXT      NOT NULL,
    created_at  DATETIME        NOT NULL,
    updated_at  DATETIME        NOT NULL,
    UNIQUE KEY uq_saved_profiles_public (public_id),
    KEY idx_saved_profiles_user (github_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
