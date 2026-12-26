<?php

namespace App\Models;

use App\Support\TextSearch;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

/** Someone who can sign in. A client belongs to a member and carries the same name. */
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory;

    public const ADMIN = 'admin';

    public const COACH = 'coach';

    public const CLIENT = 'client';

    public const STAFF = [self::ADMIN, self::COACH];

    public const ROLES = [self::ADMIN, self::COACH, self::CLIENT];

    protected $fillable = ['name', 'email', 'password', 'role', 'member_id', 'is_active', 'must_change_password'];

    protected $hidden = ['password'];

    protected $attributes = ['role' => self::CLIENT, 'member_id' => null, 'is_active' => true, 'must_change_password' => false];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'is_active' => 'boolean', 'must_change_password' => 'boolean'];
    }

    /** @return BelongsTo<Member, $this> */
    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    /** @return HasMany<Subscription, $this> the private classes this coach gives */
    public function packages(): HasMany
    {
        return $this->hasMany(Subscription::class, 'coach_id');
    }

    #[Scope]
    protected function activeCoaches(Builder $query): void
    {
        $query->where('role', self::COACH)->where('is_active', true);
    }

    /** Validates the id of someone who can be given private classes. */
    public static function existingCoach(): Exists
    {
        return Rule::exists('users', 'id')->where('role', self::COACH)->where('is_active', true);
    }

    /** Whether they can sign in, as the list shows it. Follows accessSql(). */
    public function access(): string
    {
        return match (true) {
            ! $this->is_active => 'blocked',
            $this->must_change_password => 'firstPassword',
            default => 'allowed',
        };
    }

    /** access() in SQL. */
    public static function accessSql(): string
    {
        return "CASE WHEN users.is_active = 0 THEN 'blocked'
            WHEN users.must_change_password = 1 THEN 'firstPassword' ELSE 'allowed' END";
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ADMIN;
    }

    public function isStaff(): bool
    {
        return in_array($this->role, self::STAFF, true);
    }

    /** Finds part of a name or email. */
    #[Scope]
    protected function search(Builder $query, ?string $text): void
    {
        TextSearch::apply($query, ['users.name', 'users.email'], $text);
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
