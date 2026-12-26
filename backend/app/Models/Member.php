<?php

namespace App\Models;

use App\Support\TextSearch;
use Database\Factories\MemberFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Member extends Model
{
    /** @use HasFactory<MemberFactory> */
    use HasFactory;

    public const MEMBERSHIPS = ['active', 'upcoming', 'expired', 'none'];

    protected $fillable = ['name', 'phone', 'email', 'birth_date', 'notes'];

    protected function casts(): array
    {
        return ['birth_date' => 'date:Y-m-d'];
    }

    /** @return HasMany<Subscription, $this> */
    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    /** @return HasOne<User, $this> */
    public function user(): HasOne
    {
        return $this->hasOne(User::class);
    }

    /** Adds the last day of the latest subscription, and whether one is running today. */
    #[Scope]
    protected function withMembership(Builder $query): void
    {
        $query->select('members.*')
            ->withMax('subscriptions as ends_on', 'ends_on')
            ->withExists(['subscriptions as is_active' => fn (Builder $q) => $q->current()]);
    }

    /** Finds part of a name, phone or email. */
    #[Scope]
    protected function search(Builder $query, ?string $text): void
    {
        TextSearch::apply($query, ['members.name', 'members.phone', 'members.email'], $text);
    }

    #[Scope]
    protected function membership(Builder $query, ?string $membership): void
    {
        $current = fn (Builder $q) => $q->current();
        $notOver = fn (Builder $q) => $q->where('ends_on', '>=', today()->toDateString());

        match ($membership) {
            'active' => $query->whereHas('subscriptions', $current),
            'upcoming' => $query->whereDoesntHave('subscriptions', $current)->whereHas('subscriptions', $notOver),
            'expired' => $query->has('subscriptions')->whereDoesntHave('subscriptions', $notOver),
            'none' => $query->doesntHave('subscriptions'),
            default => null,
        };
    }

    /** Needs the values of withMembership(). */
    public function membershipStatus(): string
    {
        return match (true) {
            $this->ends_on === null => 'none',
            (bool) $this->is_active => 'active',
            $this->ends_on >= today()->toDateString() => 'upcoming',
            default => 'expired',
        };
    }
}
