<?php

declare(strict_types=1);

namespace GesGym;

final class Response
{
    private function __construct(
        private readonly int $status,
        private readonly array $body,
    ) {
    }

    public static function ok(array $body): self
    {
        return new self(200, $body);
    }

    /** @param array<string, string> $fields */
    public static function error(int $status, string $message, array $fields = []): self
    {
        $error = ['message' => $message];
        if ($fields !== []) {
            $error['fields'] = $fields;
        }

        return new self($status, ['error' => $error]);
    }

    public function send(): void
    {
        http_response_code($this->status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($this->body, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }
}
