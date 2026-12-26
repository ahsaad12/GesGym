<?php

declare(strict_types=1);

namespace GesGym;

use RuntimeException;

/** Thrown anywhere in a request to end it with a client-facing error. */
final class HttpException extends RuntimeException
{
    /** @param array<string, string> $fields validation messages keyed by field name */
    public function __construct(
        public readonly int $status,
        string $message,
        public readonly array $fields = [],
    ) {
        parent::__construct($message);
    }
}
