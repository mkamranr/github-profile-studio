<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Helpers\Http;

/**
 * Optional AI writing suggestions via any OpenAI-compatible chat-completions
 * API configured by the site owner (for example a local Ollama). Disabled by
 * default; there is no built-in provider and no paid dependency.
 */
final class AiService
{
    public const FIELDS = ['tagline', 'intro', 'about'];

    public static function enabled(): bool
    {
        return (bool) Config::get('ai.enabled') && Config::get('ai.base_url') && Config::get('ai.model');
    }

    /** Site-wide daily cap, counted in a small locked file. Returns false when the cap is reached. */
    public static function takeDailyQuota(): bool
    {
        $limit = max(1, (int) Config::get('ai.daily_limit', 300));
        $file = Config::get('paths.cache') . '/ai-quota.json';
        $fp = @fopen($file, 'c+');
        if (!$fp) {
            return true;
        }
        try {
            flock($fp, LOCK_EX);
            $d = json_decode((string) stream_get_contents($fp), true);
            $today = gmdate('Y-m-d');
            $n = (is_array($d) && ($d['day'] ?? '') === $today) ? (int) $d['n'] : 0;
            if ($n >= $limit) {
                return false;
            }
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode(['day' => $today, 'n' => $n + 1]));
            return true;
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
        }
    }

    /**
     * @param array{name?: string, tagline?: string, role?: string, tech?: list<string>, current?: string, tone?: string} $ctx
     * @return list<string> up to 3 suggestions
     */
    public function suggest(string $field, array $ctx): array
    {
        $clean = static fn ($v, int $max) => mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v) ?? ''), 0, $max);
        $name = $clean($ctx['name'] ?? '', 80);
        $tagline = $clean($ctx['tagline'] ?? '', 140);
        $tech = implode(', ', array_slice(array_map(static fn ($t) => $clean($t, 40), (array) ($ctx['tech'] ?? [])), 0, 20));
        $current = $clean($ctx['current'] ?? '', 800);
        $tone = in_array($ctx['tone'] ?? '', ['professional', 'friendly', 'playful', 'concise'], true) ? $ctx['tone'] : 'friendly';

        $ask = match ($field) {
            'tagline' => 'Write 3 alternative one-line GitHub profile taglines (max 70 characters each), in the style "Role | Focus".',
            'intro' => 'Write 3 alternative one- or two-sentence introductions (max 220 characters each) for the top of a GitHub profile README.',
            default => 'Write 3 alternative short "About me" paragraphs (max 400 characters each) for a GitHub profile README. Plain Markdown, no headings.',
        };
        $facts = array_filter([
            $name !== '' ? "Name: $name" : '',
            $tagline !== '' && $field !== 'tagline' ? "Headline: $tagline" : '',
            $tech !== '' ? "Technologies: $tech" : '',
            $current !== '' ? "Current text to improve: $current" : '',
        ]);
        $messages = [
            ['role' => 'system', 'content' => 'You help developers write their GitHub profile README. Be specific, honest and avoid buzzwords and invented facts (no fake numbers, employers or awards). Reply ONLY with a JSON array of 3 strings.'],
            ['role' => 'user', 'content' => $ask . " Tone: $tone.\n" . implode("\n", $facts)],
        ];

        $headers = ['Content-Type' => 'application/json'];
        $key = (string) Config::get('ai.api_key', '');
        if ($key !== '') {
            $headers['Authorization'] = 'Bearer ' . $key;
        }
        $url = rtrim((string) Config::get('ai.base_url'), '/') . '/chat/completions';
        // http is allowed here because a local model server (e.g. Ollama on localhost) is the common free setup.
        $res = Http::request('POST', $url, $headers, (string) json_encode([
            'model' => Config::get('ai.model'),
            'messages' => $messages,
            'temperature' => 0.8,
            'max_tokens' => 500,
        ]), (int) Config::get('ai.timeout', 25), ['https', 'http']);

        $text = $res['json']['choices'][0]['message']['content'] ?? null;
        if ($res['status'] !== 200 || !is_string($text)) {
            error_log('[GPS] AI suggestion failed with HTTP ' . $res['status']);
            throw new \RuntimeException('The AI service did not respond. Please try again later.');
        }
        return self::parseSuggestions($text, $field === 'tagline' ? 100 : ($field === 'intro' ? 300 : 600));
    }

    /** Accepts a JSON array or a numbered/bulleted list; strips HTML and limits length. */
    public static function parseSuggestions(string $text, int $max): array
    {
        $text = trim(preg_replace('/^```(?:json)?|```$/m', '', $text) ?? '');
        $list = json_decode($text, true);
        if (!is_array($list) && preg_match('/\[[\s\S]*\]/', $text, $m)) {
            $list = json_decode($m[0], true);
        }
        if (!is_array($list)) {
            $list = preg_split('/\n+/', $text) ?: [];
        }
        $out = [];
        foreach ($list as $item) {
            if (!is_string($item)) {
                continue;
            }
            $s = trim(strip_tags($item));
            $s = preg_replace('/^\s*(?:\d+[.)]|[-*•])\s*/u', '', $s) ?? '';
            $s = trim($s, " \t\"'");
            if ($s !== '') {
                $out[] = mb_substr($s, 0, $max);
            }
            if (count($out) === 3) {
                break;
            }
        }
        return $out;
    }
}
