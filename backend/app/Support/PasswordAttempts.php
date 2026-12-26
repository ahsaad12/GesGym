<?php

namespace App\Support;

use App\Exceptions\ApiException;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/** Five wrong passwords for one account from one address lock it for a while. */
class PasswordAttempts
{
    private const MAX = 5;

    private const MINUTES = 15;

    private readonly string $key;

    public function __construct(string $email, ?string $ip)
    {
        // The database treats "é" as "e", so both must count as the same account.
        $this->key = Str::transliterate('password:'.Str::lower($email)."|$ip");
    }

    public function ensureAllowed(): void
    {
        if (RateLimiter::tooManyAttempts($this->key, self::MAX)) {
            throw new ApiException(
                429,
                'too_many_attempts',
                'Too many failed attempts. Try again later.',
                ['minutes' => (int) ceil(RateLimiter::availableIn($this->key) / 60)],
            );
        }
    }

    public function failed(): void
    {
        RateLimiter::hit($this->key, self::MINUTES * 60);
    }

    public function succeeded(): void
    {
        RateLimiter::clear($this->key);
    }
}
