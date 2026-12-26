<?php

declare(strict_types=1);

namespace GesGym;

use DateTimeImmutable;

/**
 * Reads typed values from untrusted input. Problems are collected per field;
 * call validate() before using any of the values.
 */
final class Input
{
    /** @var array<string, string> */
    private array $errors = [];

    /** @param array<string, mixed> $data */
    public function __construct(private readonly array $data)
    {
    }

    public function text(string $field, int $maxLength): string
    {
        return $this->optionalText($field, $maxLength) ?? $this->fail($field, 'is required', '');
    }

    /** Blank text becomes null. */
    public function optionalText(string $field, int $maxLength): ?string
    {
        $value = $this->data[$field] ?? '';
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            return $this->fail($field, 'must be text', '');
        }
        $value = trim($value);
        if (mb_strlen($value) > $maxLength) {
            return $this->fail($field, "must be at most $maxLength characters", '');
        }

        return $value === '' ? null : $value;
    }

    public function optionalEmail(string $field): ?string
    {
        $value = $this->optionalText($field, 190);
        if ($value !== null && $value !== '' && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->fail($field, 'must be a valid email address', null);
        }

        return $value === null ? null : strtolower($value);
    }

    public function date(string $field): string
    {
        return $this->optionalDate($field) ?? $this->fail($field, 'is required', '');
    }

    public function optionalDate(string $field): ?string
    {
        $value = $this->data[$field] ?? '';
        if ($value === '') {
            return null;
        }
        $date = is_string($value) && preg_match('/^(19|20)\d\d-\d\d-\d\d$/D', $value)
            ? DateTimeImmutable::createFromFormat('!Y-m-d', $value)
            : false;
        // Comparing catches dates PHP would roll over, such as February 30.
        if (!$date || $date->format('Y-m-d') !== $value) {
            return $this->fail($field, 'must be a valid date', '');
        }

        return $value;
    }

    public function integer(string $field, int $min, int $max): int
    {
        $value = $this->data[$field] ?? null;
        if (!is_int($value) || $value < $min || $value > $max) {
            return $this->fail($field, "must be a whole number from $min to $max", $min);
        }

        return $value;
    }

    /** An amount in cents, so that sums and comparisons are exact. */
    public function cents(string $field, int $min): int
    {
        $value = $this->data[$field] ?? null;
        $cents = is_int($value) || is_float($value) ? round($value * 100) : -1;
        if ($cents < $min || $cents > 9_999_999_999 || abs($value * 100 - $cents) > 0.0001) {
            $least = number_format($min / 100, 2, '.', '');
            return $this->fail($field, "must be an amount of at least $least with up to 2 decimals", $min);
        }

        return (int) $cents;
    }

    public function boolean(string $field): bool
    {
        $value = $this->data[$field] ?? null;

        return is_bool($value) ? $value : $this->fail($field, 'must be true or false', false);
    }

    /** @param list<string> $choices */
    public function choice(string $field, array $choices): string
    {
        $value = $this->data[$field] ?? null;

        return in_array($value, $choices, true)
            ? $value
            : $this->fail($field, 'must be one of: ' . implode(', ', $choices), $choices[0]);
    }

    public function validate(): void
    {
        if ($this->errors !== []) {
            throw new HttpException(422, 'Some information is missing or invalid.', $this->errors);
        }
    }

    /** Records the first problem of a field and returns a placeholder. */
    private function fail(string $field, string $problem, mixed $placeholder): mixed
    {
        $this->errors[$field] ??= ucfirst(str_replace('_', ' ', $field)) . " $problem.";

        return $placeholder;
    }
}
