<?php
declare(strict_types=1);

namespace App;

/**
 * Interface language selection. Dictionaries live in public/data/i18n/<lang>.json
 * ({"name": "Español", "dir": "ltr", "strings": {...}, "patterns": {...}}) and are
 * applied in the browser by assets/js/i18n.js. English is the source language.
 */
final class I18n
{
    private static ?array $languages = null;
    private static ?string $current = null;

    /** @return array<string, string> code => native name (English first) */
    public static function languages(): array
    {
        if (self::$languages !== null) {
            return self::$languages;
        }
        $langs = ['en' => 'English'];
        foreach (glob(Config::get('paths.public') . '/data/i18n/*.json') ?: [] as $file) {
            $code = basename($file, '.json');
            if (!preg_match('/^[a-z]{2}(-[A-Z]{2})?$/', $code)) {
                continue;
            }
            // "name" is the first key in every dictionary, so the first bytes are enough.
            $head = (string) file_get_contents($file, false, null, 0, 300);
            $name = preg_match('/"name"\s*:\s*"([^"]+)"/u', $head, $m) ? $m[1] : $code;
            $langs[$code] = $name;
        }
        return self::$languages = $langs;
    }

    public static function current(): string
    {
        if (self::$current !== null) {
            return self::$current;
        }
        $available = self::languages();
        $cookie = $_COOKIE['gps_lang'] ?? '';
        if (is_string($cookie) && isset($available[$cookie])) {
            return self::$current = $cookie;
        }
        // Accept-Language: "pt-BR,pt;q=0.9,en;q=0.8"
        $header = (string) ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '');
        $prefs = [];
        foreach (explode(',', $header) as $part) {
            $bits = explode(';q=', trim($part));
            $tag = trim($bits[0]);
            if ($tag !== '') {
                $prefs[$tag] = isset($bits[1]) ? (float) $bits[1] : 1.0;
            }
        }
        arsort($prefs);
        foreach (array_keys($prefs) as $tag) {
            [$lang, $region] = array_pad(explode('-', $tag, 2), 2, '');
            $exact = strtolower($lang) . ($region !== '' ? '-' . strtoupper($region) : '');
            if (isset($available[$exact])) {
                return self::$current = $exact;
            }
            foreach (array_keys($available) as $code) {
                if (strtolower(explode('-', $code)[0]) === strtolower($lang)) {
                    return self::$current = $code;
                }
            }
        }
        return self::$current = 'en';
    }

    /** The dictionary JSON for the current language, or '' for English. */
    public static function dictionaryJson(): string
    {
        $lang = self::current();
        if ($lang === 'en') {
            return '';
        }
        $file = Config::get('paths.public') . '/data/i18n/' . $lang . '.json';
        $d = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        if (!is_array($d)) {
            return '';
        }
        return (string) json_encode(['lang' => $lang, 'strings' => $d['strings'] ?? [], 'patterns' => $d['patterns'] ?? []],
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
