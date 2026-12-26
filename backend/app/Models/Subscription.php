<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** One purchase of a plan. The price is copied, so later price changes do not alter debts. */
class Subscription extends Model
{
    protected $fillable = ['member_id', 'plan_id', 'price', 'currency', 'starts_on', 'ends_on'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d'];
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

    /** Newest first, with what SubscriptionResource shows. */
    #[Scope]
    protected function forDisplay(Builder $query): void
    {
        $query->with('plan')->withSum('payments', 'amount')->latest('starts_on')->latest('id');
    }

    #[Scope]
    protected function current(Builder $query): void
    {
        $today = today()->toDateString();
        $query->where('starts_on', '<=', $today)->where('ends_on', '>=', $today);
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
