<?php

namespace App\Services;

use App\Models\Member;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Members to contact: memberships to renew and debts to collect. */
class FollowUpService
{
    /**
     * Members whose last membership day is $from to $to days from today. Only the latest one
     * counts, so members who already renewed are left out. Day passes are ignored: they are
     * not meant to be renewed. Packages of private classes are no memberships.
     *
     * @param  'asc'|'desc'  $order
     * @return Collection<int, Member> with `ends_on`
     */
    public function endingBetween(int $from, int $to, string $order): Collection
    {
        $latest = DB::table('subscriptions')
            ->select('member_id')->selectRaw('MAX(ends_on) AS ends_on')
            ->whereNull('class_count')
            ->whereColumn('ends_on', '>', 'starts_on')
            ->groupBy('member_id');

        return Member::query()
            ->select(['members.id', 'members.name', 'members.phone', 'latest.ends_on'])
            ->joinSub($latest, 'latest', 'latest.member_id', '=', 'members.id')
            ->whereBetween('latest.ends_on', [
                today()->addDays($from)->toDateString(),
                today()->addDays($to)->toDateString(),
            ])
            ->orderBy('latest.ends_on', $order)->orderBy('name')->orderBy('id')
            ->get();
    }

    /**
     * Everyone who owes money, oldest debt first.
     *
     * @return Collection<int, Member> with `since`, `balance_usd` and `balance_lbp`
     */
    public function unpaid(): Collection
    {
        $debts = DB::table('subscriptions')
            ->select(['member_id', 'currency', 'starts_on'])
            ->selectRaw('price - (SELECT COALESCE(SUM(amount), 0) FROM payments
                         WHERE payments.subscription_id = subscriptions.id) AS due');

        return Member::query()
            ->select(['members.id', 'members.name', 'members.phone'])
            ->selectRaw("MIN(debts.starts_on) AS since,
                         SUM(IF(debts.currency = 'USD', debts.due, 0)) AS balance_usd,
                         SUM(IF(debts.currency = 'LBP', debts.due, 0)) AS balance_lbp")
            ->joinSub($debts, 'debts', 'debts.member_id', '=', 'members.id')
            ->where('debts.due', '>', 0)
            ->groupBy('members.id', 'members.name', 'members.phone')
            ->orderBy('since')->orderBy('name')->orderBy('id')
            ->get();
    }
}
