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

    /** Without packages of private classes, which do not let anyone train on their own.
     *
     * @return HasMany<Subscription, $this>
     */
    public function memberships(): HasMany
    {
        return $this->subscriptions()->whereNull('class_count');
    }

    /** @return HasMany<Subscription, $this> also packages of private classes, the first to start first */
    public function runningSubscriptions(): HasMany
    {
        return $this->subscriptions()->notEnded()->oldest('starts_on')->oldest('id');
    }

    /** @return HasOne<Subscription, $this> the one that ends last */
    public function latestSubscription(): HasOne
    {
        return $this->hasOne(Subscription::class)->latestOfMany(['ends_on', 'id']);
    }

    /** @return HasOne<User, $this> */
    public function user(): HasOne
    {
        return $this->hasOne(User::class);
    }

    /** Adds the last day of the latest membership, and whether one is running today. */
    #[Scope]
    protected function withMembership(Builder $query): void
    {
        $query->select('members.*')
            ->withMax('memberships as ends_on', 'ends_on')
            ->withExists(['memberships as is_active' => fn (Builder $q) => $q->current()]);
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
        $notOver = fn (Builder $q) => $q->notEnded();

        match ($membership) {
            'active' => $query->whereHas('memberships', $current),
            'upcoming' => $query->whereDoesntHave('memberships', $current)->whereHas('memberships', $notOver),
            'expired' => $query->has('memberships')->whereDoesntHave('memberships', $notOver),
            'none' => $query->doesntHave('memberships'),
            default => null,
        };
    }

    /**
     * Needs runningSubscriptions with their plans.
     *
     * @return list<string> the plans that have not ended
     */
    public function planNames(): array
    {
        return $this->runningSubscriptions->pluck('plan.name')->unique()->values()->all();
    }

    /** The names of planNames() in one text, in SQL. Members with the same plans have the same text. */
    public static function planNamesSql(): string
    {
        $today = today()->toDateString();

        return "(SELECT GROUP_CONCAT(DISTINCT plans.name ORDER BY plans.name SEPARATOR ', ') FROM subscriptions
            JOIN plans ON plans.id = subscriptions.plan_id
            WHERE subscriptions.member_id = members.id AND subscriptions.ends_on >= '$today')";
    }

    /**
     * Needs runningSubscriptions and latestSubscription.
     *
     * @return list<int> those that have not ended, or else the latest one
     */
    public function editableSubscriptionIds(): array
    {
        return $this->runningSubscriptions->pluck('id')->all()
            ?: array_filter([$this->latestSubscription?->id]);
    }

    /** membershipStatus() in SQL. */
    public static function membershipSql(): string
    {
        $today = today()->toDateString();
        $has = fn (string $condition) => "EXISTS (SELECT 1 FROM subscriptions WHERE subscriptions.member_id = members.id
            AND subscriptions.class_count IS NULL AND $condition)";

        return "CASE WHEN {$has("'$today' BETWEEN subscriptions.starts_on AND subscriptions.ends_on")} THEN 'active'
            WHEN {$has("subscriptions.ends_on >= '$today'")} THEN 'upcoming'
            WHEN {$has('TRUE')} THEN 'expired' ELSE 'none' END";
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
