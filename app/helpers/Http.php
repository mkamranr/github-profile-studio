<?php
declare(strict_types=1);

namespace App\Helpers;

/** Minimal cURL client for server-to-server calls (OAuth, GraphQL, AI). */
final class Http
{
    /**
     * @param array<string,string> $headers
     * @return array{status: int, body: string, json: mixed}
     */
    public static function request(string $method, string $url, array $headers = [], ?string $body = null, int $timeout = 10, array $allowedSchemes = ['https']): array
    {
        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
        if (!in_array($scheme, $allowedSchemes, true)) {
            throw new \RuntimeException('URL scheme not allowed.');
        }
        $h = [];
        foreach ($headers as $k => $v) {
            $h[] = "$k: $v";
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => $h,
            CURLOPT_TIMEOUT        => $timeout,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS      => in_array('http', $allowedSchemes, true) ? (CURLPROTO_HTTPS | CURLPROTO_HTTP) : CURLPROTO_HTTPS,
            CURLOPT_MAXFILESIZE    => 4 * 1024 * 1024,
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
        $res = curl_exec($ch);
        $status = $res === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($res === false) {
            error_log('[GPS] HTTP request failed: ' . parse_url($url, PHP_URL_HOST) . ' — ' . curl_error($ch));
        }
        curl_close($ch);
        $text = (string) $res;
        return ['status' => $status, 'body' => $text, 'json' => json_decode($text, true)];
    }
}
