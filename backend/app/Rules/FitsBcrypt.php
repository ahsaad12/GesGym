<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** bcrypt ignores everything after 72 bytes and refuses NUL bytes. An Arabic letter takes two bytes. */
class FitsBcrypt implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && (strlen($value) > 72 || str_contains($value, "\0"))) {
            $fail('validation.fits_bcrypt')->translate();
        }
    }
}
