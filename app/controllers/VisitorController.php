<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Validator;
use App\Middleware\RateLimiter;
use App\Services\SvgService;
use App\Services\VisitorService;

/**
 * GET /api/views/{username}  (rewritten to api/visitor-counter.php?username=…)
 * Returns an SVG badge by default, or JSON with ?format=json.
 *
 * Note: GitHub fetches README images through its camo proxy and other caches
 * may sit in between, so the number reflects observed image requests, not
 * guaranteed unique human visitors.
 */
final class VisitorController
{
    public function __construct(
        private VisitorService $visitors = new VisitorService(),
        private SvgService $svg = new SvgService(),
        private RateLimiter $limiter = new RateLimiter(),
    ) {
    }

    public function show(): never
    {
        Response::methodGuard();
        $username = Validator::githubUsername($_GET['username'] ?? null);
        $format = Validator::enum($_GET['format'] ?? 'svg', ['svg', 'json'], 'svg');

        $label      = Validator::label($_GET['label'] ?? null, 'Profile views');
        $color      = Validator::color($_GET['color'] ?? null, '2f81f7');
        $labelColor = Validator::color($_GET['label_color'] ?? ($_GET['labelColor'] ?? null), '555555');
        $style      = Validator::enum($_GET['style'] ?? 'flat', SvgService::STYLES, 'flat');
        $icon       = Validator::bool($_GET['icon'] ?? null);
        $abbr       = Validator::enum($_GET['abbreviated'] ?? 'full', ['full', 'short'], 'full');
        $base       = Validator::int($_GET['base'] ?? '0', 0, 1_000_000, 0);

        if ($username === null) {
            $format === 'json'
                ? Response::error('invalid_username', 'Invalid GitHub username.', 422)
                : Response::svg($this->svg->badge($label, 'invalid user', 'e05d44', $labelColor, $style, $icon));
        }
        if (!$this->visitors->enabled()) {
            $format === 'json'
                ? Response::error('disabled', 'Visitor counters are disabled on this server.', 503)
                : Response::svg($this->svg->badge($label, 'disabled', '9f9f9f', $labelColor, $style, $icon));
        }

        // When over the limit we still return the badge, just without counting.
        $rl = $this->limiter->hit('visitor', null);
        $peek = ($_GET['peek'] ?? '') === '1';  // editor previews read without incrementing
        try {
            $count = $this->visitors->hit($username, $rl['allowed'] && !$peek);
        } catch (\Throwable $e) {
            error_log('[GPS] visitor counter: ' . $e->getMessage());
            $format === 'json'
                ? Response::error('unavailable', 'Counter storage is unavailable.', 503)
                : Response::svg($this->svg->badge($label, 'unavailable', '9f9f9f', $labelColor, $style, $icon));
        }

        $count += $base;
        if ($format === 'json') {
            Response::json(['success' => true, 'data' => ['username' => strtolower($username), 'views' => $count]]);
        }
        Response::svg($this->svg->badge($label, SvgService::formatCount($count, $abbr), $color, $labelColor, $style, $icon));
    }
}
