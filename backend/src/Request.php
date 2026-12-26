<?php

declare(strict_types=1);

namespace GesGym;

final class Request
{
    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly string $ip,
        private readonly string $contentType,
        private readonly string $body,
        /** @var array<string, mixed> */
        public readonly array $query,
    ) {
    }

    public static function fromGlobals(): self
    {
        $path = explode('?', $_SERVER['REQUEST_URI'], 2)[0];

        return new self(
            $_SERVER['REQUEST_METHOD'],
            rtrim($path, '/'),
            $_SERVER['REMOTE_ADDR'],
            $_SERVER['CONTENT_TYPE'] ?? '',
            (string) file_get_contents('php://input'),
            $_GET,
        );
    }

    public function isJson(): bool
    {
        return strtolower(trim(explode(';', $this->contentType)[0])) === 'application/json';
    }

    /** @return array<string, mixed> */
    public function json(): array
    {
        $data = json_decode($this->body, true);
        if (!is_array($data)) {
            throw new HttpException(400, 'bad_request', 'The request body must be a JSON object.');
        }

        return $data;
    }
}
