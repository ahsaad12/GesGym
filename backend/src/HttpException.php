<?php

declare(strict_types=1);

namespace GesGym;

use RuntimeException;

/**
 * Thrown anywhere in a request to end it with a client-facing error. Clients
 * translate $errorCode and $params; the message is for developers.
 */
final class HttpException extends RuntimeException
{
    /**
     * @param array<string, string> $fields validation messages keyed by field name
     * @param array<string, int|float|string> $params values the translated message needs
     */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $fields = [],
        public readonly array $params = [],
    ) {
        parent::__construct($message);
    }
}
