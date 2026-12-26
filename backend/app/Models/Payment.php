<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * `paid_amount` is the money received. `amount` is what it takes off the debt, in the
 * currency of the subscription. They differ when the payment was converted.
 */
class Payment extends Model
{
    public const METHODS = ['cash', 'card', 'transfer'];

    protected $fillable = ['amount', 'paid_amount', 'paid_currency', 'exchange_rate', 'method', 'paid_on', 'recorded_by'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'exchange_rate' => 'integer',
            'paid_on' => 'date:Y-m-d',
        ];
    }

    /** @return BelongsTo<Subscription, $this> */
    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    /** Adds the member, plan and receipt details that PaymentResource shows. */
    #[Scope]
    protected function detailed(Builder $query): void
    {
        $query->join('subscriptions', 'subscriptions.id', '=', 'payments.subscription_id')
            ->join('members', 'members.id', '=', 'subscriptions.member_id')
            ->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
            ->leftJoin('users', 'users.id', '=', 'payments.recorded_by')
            ->select([
                'payments.*',
                'subscriptions.currency',
                'subscriptions.starts_on',
                'subscriptions.ends_on',
                'subscriptions.member_id',
                'members.name as member_name',
                'members.phone as member_phone',
                'plans.name as plan_name',
                'users.name as recorder_name',
            ])
            ->selectRaw('subscriptions.price - (SELECT SUM(others.amount) FROM payments others
                         WHERE others.subscription_id = subscriptions.id) AS subscription_due');
    }

    /** One member's payments, newest first. */
    #[Scope]
    protected function ofMember(Builder $query, Member $member): void
    {
        $query->detailed()->where('subscriptions.member_id', $member->id)
            ->latest('payments.paid_on')->latest('payments.id');
    }
}
