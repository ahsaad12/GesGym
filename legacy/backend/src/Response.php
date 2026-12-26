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

    public static function error(HttpException $e): self
    {
        $error = ['code' => $e->errorCode, 'message' => $e->getMessage()];
        if ($e->fields !== []) {
            $error['fields'] = $e->fields;
        }
        if ($e->params !== []) {
            $error['params'] = $e->params;
        }

        return new self($e->status, ['error' => $error]);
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
