<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;

/** A number with up to two decimals in USD, or a whole number in LBP. */
class Amount implements DataAwareRule, ValidationRule
{
    /** @var array<string, mixed> */
    private array $data = [];

    /** @param int $minCents the smallest amount, in hundredths */
    public function __construct(private readonly int $minCents = 0) {}

    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $isLbp = ($this->data['currency'] ?? null) === 'LBP';
        $cents = is_int($value) || is_float($value) ? round($value * 100) : -1;

        // The limit is 10 billion, which leaves room for exact currency conversion.
        if ($cents < $this->minCents || $cents > 1e12) {
            $fail($this->minCents > 0 ? 'validation.amount_above_zero' : 'validation.amount')->translate();
        } elseif (abs($value * 100 - $cents) > 0.001 || ($isLbp && $cents % 100 !== 0)) {
            $fail($isLbp ? 'validation.amount_whole' : 'validation.amount_decimals')->translate();
        }
    }
}
