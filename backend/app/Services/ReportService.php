<?php

namespace App\Services;

use App\Models\Member;
use App\Models\Payment;
use App\Models\Subscription;
use App\Support\Money;
use Illuminate\Support\Collection;

/** Summaries of how the gym is doing: now, and on one day. */
class ReportService
{
    private const CHART_DAYS = 14;

    private const ENDING_SOON_DAYS = 7;

    /** Backups are made daily, but a gym may close for a long weekend. */
    private const BACKUP_OLD_DAYS = 3;

    public function __construct(
        private readonly FollowUpService $followUp,
        private readonly BackupService $backup,
    ) {}

    public function dashboard(): array
    {
        $today = today()->toDateString();
        $monthStart = today()->startOfMonth()->toDateString();
        $chartStart = today()->subDays(self::CHART_DAYS - 1);

        $received = Payment::query()
            ->select(['paid_on', 'paid_currency'])->selectRaw('SUM(paid_amount) AS total')
            ->whereBetween('paid_on', [min($monthStart, $chartStart->toDateString()), $today])
            ->groupBy('paid_on', 'paid_currency')
            ->toBase()->get();
        $days = collect(range(0, self::CHART_DAYS - 1))
            ->map(fn (int $i) => $chartStart->copy()->addDays($i)->toDateString())
            ->map(fn (string $day) => ['day' => $day] + $this->balance($received->where('paid_on', $day), 'total'));

        $unpaid = $this->followUp->unpaid();
        $lastBackup = $this->backup->lastDay();

        return [
            'today' => $today,
            'backup' => [
                'last_day' => $lastBackup,
                'is_old' => $lastBackup === null
                    || $lastBackup < today()->subDays(self::BACKUP_OLD_DAYS)->toDateString(),
            ],
            'received_today' => $this->balance($received->where('paid_on', $today), 'total'),
            'received_month' => $this->balance($received->where('paid_on', '>=', $monthStart), 'total'),
            'days' => $days,
            'members' => [
                'total' => Member::count(),
                'active' => Member::membership('active')->count(),
                'new_this_month' => Member::where('created_at', '>=', $monthStart)->count(),
            ],
            'ending_soon' => $this->followUp->endingBetween(0, self::ENDING_SOON_DAYS, 'asc')->count(),
            'unpaid' => [
                'members' => $unpaid->count(),
                'balance' => [
                    'USD' => $this->sum($unpaid->pluck('balance_usd')),
                    'LBP' => $this->sum($unpaid->pluck('balance_lbp')),
                ],
            ],
        ];
    }

    /**
     * Everything that happened on one day. Payments count on the day they were made, members
     * and subscriptions on the day they were entered.
     *
     * @return array{payments: Collection, methods: Collection, totals: array, subscriptions: Collection, members: Collection}
     */
    public function daily(string $date): array
    {
        $payments = Payment::detailed()->where('payments.paid_on', $date)
            ->latest('payments.id')->get();

        return [
            'payments' => $payments,
            'methods' => collect(Payment::METHODS)->mapWithKeys(fn (string $method) => [
                $method => $this->balance($payments->where('method', $method), 'paid_amount'),
            ]),
            'totals' => $this->balance($payments, 'paid_amount'),
            'subscriptions' => Subscription::with(['member', 'plan'])->whereDate('created_at', $date)->oldest('id')->get(),
            'members' => Member::whereDate('created_at', $date)->oldest('id')->get(['id', 'name', 'phone']),
        ];
    }

    /**
     * Adds up each currency on its own.
     *
     * @return array{USD: float, LBP: float}
     */
    private function balance(Collection $rows, string $column): array
    {
        return collect(Money::CURRENCIES)
            ->mapWithKeys(fn (string $currency) => [
                $currency => $this->sum($rows->where('paid_currency', $currency)->pluck($column)),
            ])->all();
    }

    private function sum(Collection $amounts): float
    {
        return $amounts->sum(fn (string $amount) => Money::toCents($amount)) / 100;
    }
}
