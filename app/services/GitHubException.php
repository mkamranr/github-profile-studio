<?php
declare(strict_types=1);

namespace App\Services;

/** A GitHub failure that maps cleanly onto an API error response. */
final class GitHubException extends \RuntimeException
{
    public function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly int $httpStatus,
        public readonly int $resetAt = 0,
    ) {
        parent::__construct($message);
    }
}
