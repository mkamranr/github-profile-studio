<?php
declare(strict_types=1);

namespace App\Services;

use App\Helpers\Security;

/**
 * Renders small shields-style SVG badges (used by the visitor counter).
 * All text is XML-escaped and all colours are validated hex before arriving here.
 */
final class SvgService
{
    public const STYLES = ['flat', 'flat-square', 'plastic', 'for-the-badge'];

    /** Eye glyph (16×16 viewBox), drawn locally — no external icon requests. */
    private const EYE_PATH = 'M8 3C4.4 3 1.6 5.4.5 8c1.1 2.6 3.9 5 7.5 5s6.4-2.4 7.5-5C14.4 5.4 11.6 3 8 3zm0 8.3A3.3 3.3 0 1 1 8 4.7a3.3 3.3 0 0 1 0 6.6zM8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z';

    public function badge(string $label, string $value, string $color, string $labelColor, string $style = 'flat', bool $icon = false): string
    {
        $style = in_array($style, self::STYLES, true) ? $style : 'flat';
        $big = $style === 'for-the-badge';
        if ($big) {
            $label = mb_strtoupper($label);
            $value = mb_strtoupper($value);
        }
        $h = $big ? 28 : 20;
        $font = $big ? 10 : 11;
        $pad = $big ? 12 : 6;
        $iconW = $icon ? ($big ? 18 : 15) : 0;
        $labelW = $label === '' ? 0 : (int) ceil($this->textWidth($label, $big) + $pad * 2 + $iconW);
        if ($label === '' && $icon) {
            $labelW = $iconW + $pad * 2;
        }
        $valueW = (int) ceil($this->textWidth($value, $big) + $pad * 2);
        $w = $labelW + $valueW;
        $radius = match ($style) { 'flat' => 3, 'plastic' => 4, default => 0 };

        $l = Security::xml($label);
        $v = Security::xml($value);
        $title = Security::xml(trim($label . ': ' . $value, ': '));
        $ty = $big ? 18 : 14;
        $labelX = ($labelW + $iconW) / 2;
        $valueX = $labelW + $valueW / 2;
        $weight = $big ? ' font-weight="bold" letter-spacing="1"' : '';

        $gradient = '';
        $overlay = '';
        if ($style === 'flat' || $style === 'plastic') {
            $stops = $style === 'plastic'
                ? '<stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".1" stop-color="#aaa" stop-opacity=".1"/><stop offset=".9" stop-opacity=".3"/><stop offset="1" stop-opacity=".5"/>'
                : '<stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/>';
            $gradient = '<linearGradient id="s" x2="0" y2="100%">' . $stops . '</linearGradient>';
            $overlay = '<rect width="' . $w . '" height="' . $h . '" fill="url(#s)"/>';
        }

        $iconSvg = '';
        if ($icon) {
            $scale = $big ? 0.875 : 0.75;
            $iy = ($h - 16 * $scale) / 2;
            $iconSvg = '<path transform="translate(' . $pad . ' ' . $iy . ') scale(' . $scale . ')" fill="#fff" d="' . self::EYE_PATH . '"/>';
        }

        $shadow = $big ? '' : '<text x="%s" y="' . ($ty + 1) . '" fill="#010101" fill-opacity=".3">%s</text>';
        $labelText = $label === '' ? '' : ($shadow ? sprintf($shadow, $labelX, $l) : '') . '<text x="' . $labelX . '" y="' . $ty . '">' . $l . '</text>';
        $valueText = ($shadow ? sprintf($shadow, $valueX, $v) : '') . '<text x="' . $valueX . '" y="' . $ty . '">' . $v . '</text>';

        return '<svg xmlns="http://www.w3.org/2000/svg" width="' . $w . '" height="' . $h . '" role="img" aria-label="' . $title . '">'
            . '<title>' . $title . '</title>' . $gradient
            . '<clipPath id="r"><rect width="' . $w . '" height="' . $h . '" rx="' . $radius . '" fill="#fff"/></clipPath>'
            . '<g clip-path="url(#r)">'
            . '<rect width="' . $labelW . '" height="' . $h . '" fill="#' . $labelColor . '"/>'
            . '<rect x="' . $labelW . '" width="' . $valueW . '" height="' . $h . '" fill="#' . $color . '"/>'
            . $overlay . '</g>'
            . $iconSvg
            . '<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="' . $font . '"' . $weight . '>'
            . $labelText . $valueText . '</g></svg>';
    }

    /** Approximate Verdana advance widths — good enough to size the badge. */
    private function textWidth(string $text, bool $big): float
    {
        $w = 0.0;
        foreach (mb_str_split($text) as $ch) {
            $w += match (true) {
                $ch === ' ' => 3.9,
                (bool) preg_match('/[il.,:;\'|!]/', $ch) => 3.4,
                (bool) preg_match('/[fjrt()\[\]]/', $ch) => 4.6,
                (bool) preg_match('/[mwMW]/', $ch) => 10.2,
                (bool) preg_match('/[A-Z]/', $ch) => 7.6,
                (bool) preg_match('/[0-9]/', $ch) => 7.0,
                strlen($ch) > 1 => 11.0, // multibyte (emoji, CJK)
                default => 6.6,
            };
        }
        return $big ? $w * 1.0 + mb_strlen($text) * 1.1 : $w;
    }

    public static function formatCount(int $n, string $mode = 'full'): string
    {
        if ($mode === 'short') {
            return match (true) {
                $n >= 1_000_000 => rtrim(rtrim(number_format($n / 1_000_000, 1), '0'), '.') . 'M',
                $n >= 1_000 => rtrim(rtrim(number_format($n / 1_000, 1), '0'), '.') . 'k',
                default => (string) $n,
            };
        }
        return number_format($n);
    }
}
