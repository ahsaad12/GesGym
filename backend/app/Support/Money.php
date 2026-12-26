<?php

namespace App\Support;

/**
 * Exact arithmetic with amounts. Cents are integers in hundredths, and LBP amounts are
 * always whole pounds. $rate is LBP per USD.
 */
final class Money
{
    public const CURRENCIES = ['USD', 'LBP'];

    public const MAX_RATE = 1_000_000;

    public static function toCents(string|int|float|null $amount): int
    {
        return (int) round((float) $amount * 100);
    }

    public static function toDecimal(int $cents): string
    {
        return sprintf('%d.%02d', intdiv($cents, 100), $cents % 100);
    }

    /** What $cents is worth in the other currency, rounded to the nearest unit. */
    public static function convert(int $cents, string $from, string $to, ?int $rate): int
    {
        return match (true) {
            $from === $to => $cents,
            $to === 'LBP' => intdiv($cents * $rate + 50, 100) * 100,
            default => intdiv($cents * 2 + $rate, $rate * 2),
        };
    }

    /** The smallest amount of the other currency that fully covers $cents. */
    public static function cover(int $cents, string $from, string $to, ?int $rate): int
    {
        return match (true) {
            $from === $to => $cents,
            $to === 'LBP' => intdiv($cents * $rate + 99, 100) * 100,
            default => intdiv($cents + $rate - 1, $rate),
        };
    }
}
