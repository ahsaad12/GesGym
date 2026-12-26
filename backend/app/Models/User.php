<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory;

    public const ADMIN = 'admin';

    protected $fillable = ['name', 'email', 'password'];

    protected $hidden = ['password'];

    protected $attributes = ['role' => self::ADMIN];

    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ADMIN;
    }

    /** "Remember me" is not offered, so there is no token to keep. */
    public function getRememberTokenName(): string
    {
        return '';
    }

    protected function email(): Attribute
    {
        return Attribute::set(fn (string $email) => mb_strtolower($email));
    }
}
