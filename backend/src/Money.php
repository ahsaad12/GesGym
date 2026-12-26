<?php

declare(strict_types=1);

namespace GesGym;

/** Converts between DECIMAL columns, integer cents and JSON numbers. */
final class Money
{
    public static function toDecimal(int $cents): string
    {
        return sprintf('%d.%02d', intdiv($cents, 100), $cents % 100);
    }

    public static function toCents(string $decimal): int
    {
        return (int) round((float) $decimal * 100);
    }

    /**
     * DECIMAL columns arrive as strings; the API returns them as numbers.
     *
     * @param array<string, mixed> $row
     */
    public static function castRow(array $row, string ...$columns): array
    {
        foreach ($columns as $column) {
            $row[$column] = (float) $row[$column];
        }

        return $row;
    }
}
