<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One purchase of a plan. The price is copied, so later price changes do not alter debts.
 * With a `class_count` it is a package of private classes, which is no gym membership.
 */
class Subscription extends Model
{
    protected $fillable = ['member_id', 'plan_id', 'price', 'currency', 'starts_on', 'ends_on', 'class_count', 'coach_id'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'class_count' => 'integer', 'starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d'];
    }

    /** @return BelongsTo<Member, $this> */
    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    /** @return BelongsTo<Plan, $this> */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    /** @return HasMany<Payment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /** @return BelongsTo<User, $this> */
    public function coach(): BelongsTo
    {
        return $this->belongsTo(User::class, 'coach_id');
    }

    /** @return HasMany<PrivateClass, $this> newest first */
    public function classes(): HasMany
    {
        return $this->hasMany(PrivateClass::class)->latest('held_on')->latest('id');
    }

    #[Scope]
    protected function packages(Builder $query): void
    {
        $query->whereNotNull('subscriptions.class_count');
    }

    /** Packages with classes left that can still be used. */
    #[Scope]
    protected function open(Builder $query): void
    {
        $query->notEnded()
            ->whereRaw('(SELECT COUNT(*) FROM private_classes
                         WHERE private_classes.subscription_id = subscriptions.id) < subscriptions.class_count');
    }

    /** Newest first, with what SubscriptionResource shows. */
    #[Scope]
    protected function forDisplay(Builder $query): void
    {
        $query->with(['plan', 'coach'])->withCount('classes')->withSum('payments', 'amount')
            ->latest('subscriptions.starts_on')->latest('subscriptions.id');
    }

    /** Running today or later. */
    #[Scope]
    protected function notEnded(Builder $query): void
    {
        $query->where('subscriptions.ends_on', '>=', today()->toDateString());
    }

    #[Scope]
    protected function current(Builder $query): void
    {
        $today = today()->toDateString();
        $query->where('starts_on', '<=', $today)->where('ends_on', '>=', $today);
    }

    /** Follows status(). */
    #[Scope]
    protected function withStatus(Builder $query, string $status): void
    {
        $today = today()->toDateString();
        match ($status) {
            'upcoming' => $query->where('subscriptions.starts_on', '>', $today),
            'expired' => $query->where('subscriptions.ends_on', '<', $today),
            'active' => $query->current(),
        };
    }

    /** status() in SQL. */
    public static function statusSql(): string
    {
        $today = today()->toDateString();

        return "CASE WHEN subscriptions.starts_on > '$today' THEN 'upcoming'
            WHEN subscriptions.ends_on < '$today' THEN 'expired' ELSE 'active' END";
    }

    public function status(): string
    {
        return match (true) {
            $this->starts_on->isAfter(today()) => 'upcoming',
            $this->ends_on->isBefore(today()) => 'expired',
            default => 'active',
        };
    }
}
