<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;

/**
 * Reads and writes the static JSON catalogs in public/data (technologies,
 * templates). Every write is validated, atomic, and preceded by a timestamped
 * backup in storage/backups (the 20 most recent per file are kept).
 */
final class CatalogService
{
    public const SECTION_IDS = ['header', 'about', 'social', 'tech_stack', 'badges', 'github_stats', 'trophies', 'projects', 'donations', 'fun', 'visitor_counter', 'footer'];
    private const HEADER_STYLES = ['centered', 'left', 'banner', 'typing'];
    private const TECH_STYLES = ['badges', 'icons', 'names'];
    private const SOCIAL_STYLES = ['badges', 'icons', 'text'];
    private const BADGE_STYLES = ['flat', 'flat-square', 'plastic', 'for-the-badge', 'social'];

    public function dataDir(): string
    {
        return Config::get('paths.public') . '/data';
    }

    public function read(string $name): array
    {
        $file = $this->file($name);
        $json = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        return is_array($json) ? $json : [];
    }

    public function writable(string $name): bool
    {
        $file = $this->file($name);
        return is_writable($file) && is_writable(dirname($file));
    }

    public function write(string $name, array $data): bool
    {
        $file = $this->file($name);
        $this->backup($name);
        $json = json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | ($name === 'templates' ? JSON_PRETTY_PRINT : 0));
        if ($json === false) {
            return false;
        }
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
            return false;
        }
        if (!@rename($tmp, $file)) {
            @unlink($tmp);
            return false;
        }
        return true;
    }

    /** @return list<array{file: string, time: int, bytes: int}> */
    public function backups(string $name): array
    {
        $out = [];
        foreach (glob($this->backupDir() . '/' . basename($name) . '-*.json') ?: [] as $f) {
            $out[] = ['file' => basename($f), 'time' => (int) filemtime($f), 'bytes' => (int) filesize($f)];
        }
        usort($out, static fn ($a, $b) => $b['time'] <=> $a['time']);
        return $out;
    }

    public function restore(string $name, string $backupFile): bool
    {
        $base = basename($backupFile);
        if (!preg_match('/^' . preg_quote(basename($name), '/') . '-\d{8}-\d{6}-[a-f0-9]{4}\.json$/', $base)) {
            return false;
        }
        $path = $this->backupDir() . '/' . $base;
        $data = is_file($path) ? json_decode((string) file_get_contents($path), true) : null;
        return is_array($data) && $this->write($name, $data);
    }

    /* ---------------- Technologies ---------------- */

    /**
     * Validates one technology record. Returns [errors, normalised item].
     * @return array{0: list<string>, 1: array}
     */
    public function validateTech(array $in, array $categories): array
    {
        $errors = [];
        $id = strtolower(trim((string) ($in['id'] ?? '')));
        $name = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', (string) ($in['name'] ?? '')) ?? '');
        $category = (string) ($in['category'] ?? '');
        $color = strtoupper(ltrim(trim((string) ($in['color'] ?? '')), '#'));
        $logo = strtolower(trim((string) ($in['logo'] ?? '')));
        if (!preg_match('/^[a-z0-9][a-z0-9-]{0,59}$/', $id)) {
            $errors[] = 'ID must be 1–60 lowercase letters, digits or hyphens.';
        }
        if ($name === '' || mb_strlen($name) > 60) {
            $errors[] = 'Name is required (max 60 characters).';
        }
        if (!in_array($category, array_column($categories, 'id'), true)) {
            $errors[] = 'Choose a valid category.';
        }
        if (!preg_match('/^[0-9A-F]{6}$/', $color)) {
            $errors[] = 'Colour must be a 6-digit hex value.';
        }
        if ($logo !== '' && !preg_match('/^[a-z0-9]{1,60}$/', $logo)) {
            $errors[] = 'Logo slug may only contain lowercase letters and digits.';
        }
        // Use a bundled icon when one exists for the logo slug.
        $iconFile = $logo !== '' && is_file(Config::get('paths.public') . "/assets/icons/technologies/$logo.svg") ? "$logo.svg" : null;
        return [$errors, [
            'id' => $id, 'name' => $name, 'category' => $category, 'icon' => $iconFile,
            'logo' => $logo !== '' ? $logo : null, 'color' => '#' . $color, 'popular' => !empty($in['popular']),
        ]];
    }

    /* ---------------- Templates ---------------- */

    /**
     * Validates a template definition (decoded JSON).
     * @return array{0: list<string>, 1: array}
     */
    public function validateTemplate(mixed $t): array
    {
        if (!is_array($t) || array_is_list($t)) {
            return [['The template must be a JSON object.'], []];
        }
        $e = [];
        $id = (string) ($t['id'] ?? '');
        if (!preg_match('/^[a-z0-9][a-z0-9-]{0,59}$/', $id)) {
            $e[] = '"id" must be lowercase letters, digits or hyphens.';
        }
        foreach (['name' => 80, 'description' => 200] as $k => $max) {
            if (!is_string($t[$k] ?? null) || trim($t[$k]) === '' || mb_strlen($t[$k]) > $max) {
                $e[] = "\"$k\" is required (max $max characters).";
            }
        }
        if (isset($t['accent']) && !preg_match('/^#[0-9a-fA-F]{6}$/', (string) $t['accent'])) {
            $e[] = '"accent" must be a #RRGGBB colour.';
        }
        $sections = $t['sections'] ?? null;
        if (!is_array($sections) || !array_is_list($sections) || $sections === []) {
            $e[] = '"sections" must be a non-empty list.';
        } else {
            foreach ($sections as $s) {
                if (!in_array($s, self::SECTION_IDS, true)) {
                    $e[] = 'Unknown section "' . (is_scalar($s) ? $s : '?') . '". Allowed: ' . implode(', ', self::SECTION_IDS) . '.';
                }
            }
            if (count($sections) !== count(array_unique($sections))) {
                $e[] = '"sections" contains duplicates.';
            }
        }
        if (isset($t['align']) && !in_array($t['align'], ['left', 'center'], true)) {
            $e[] = '"align" must be "left" or "center".';
        }
        if (isset($t['header']['style']) && !in_array($t['header']['style'], self::HEADER_STYLES, true)) {
            $e[] = '"header.style" must be one of: ' . implode(', ', self::HEADER_STYLES) . '.';
        }
        if (isset($t['tech']['style']) && !in_array($t['tech']['style'], self::TECH_STYLES, true)) {
            $e[] = '"tech.style" must be one of: ' . implode(', ', self::TECH_STYLES) . '.';
        }
        if (isset($t['social']['style']) && !in_array($t['social']['style'], self::SOCIAL_STYLES, true)) {
            $e[] = '"social.style" must be one of: ' . implode(', ', self::SOCIAL_STYLES) . '.';
        }
        foreach (['tech', 'social'] as $k) {
            if (isset($t[$k]['badgeStyle']) && !in_array($t[$k]['badgeStyle'], self::BADGE_STYLES, true)) {
                $e[] = "\"$k.badgeStyle\" must be one of: " . implode(', ', self::BADGE_STYLES) . '.';
            }
        }
        if (isset($t['headings']) && (!is_array($t['headings']) || array_filter($t['headings'], static fn ($v) => !is_string($v) || mb_strlen($v) > 120))) {
            $e[] = '"headings" must map section ids to text (max 120 characters).';
        }
        if (strlen((string) json_encode($t)) > 20000) {
            $e[] = 'The template is too large.';
        }
        return [$e, $t];
    }

    private function file(string $name): string
    {
        if (!in_array($name, ['technologies', 'templates', 'social-platforms', 'components'], true)) {
            throw new \InvalidArgumentException('Unknown catalog.');
        }
        return $this->dataDir() . '/' . $name . '.json';
    }

    private function backupDir(): string
    {
        $dir = (string) Config::get('paths.backups');
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
            @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
        }
        return $dir;
    }

    private function backup(string $name): void
    {
        $src = $this->file($name);
        if (!is_file($src)) {
            return;
        }
        $dir = $this->backupDir();
        @copy($src, $dir . '/' . $name . '-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.json');
        $all = glob($dir . '/' . $name . '-*.json') ?: [];
        rsort($all);
        foreach (array_slice($all, 20) as $old) {
            @unlink($old);
        }
    }
}
