<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

/** A refused request. The app translates `code` and fills in `params`. */
class ApiException extends Exception
{
    /** @param array<string, string|int|float> $params */
    public function __construct(
        private readonly int $status,
        private readonly string $errorCode,
        string $message,
        private readonly array $params = [],
    ) {
        parent::__construct($message);
    }

    public function report(): bool
    {
        // Expected, so it does not belong in the log.
        return true;
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => $this->errorCode,
            'params' => (object) $this->params,
        ], $this->status);
    }
}
