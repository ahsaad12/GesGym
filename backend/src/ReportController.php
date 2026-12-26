<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use DateTimeImmutable;
use PDO;

/** Summaries of how the gym is doing: now, and on one day. */
final class ReportController
{
    private const CHART_DAYS = 14;
    private const ENDING_SOON_DAYS = 7;
    /** Backups are made daily, but a gym may close for a long weekend. */
    private const BACKUP_OLD_DAYS = 3;

    /** @param Closure(): PDO $connect */
    public function __construct(
        private readonly Closure $connect,
        private readonly Backup $backup,
    ) {
    }

    public function dashboard(): Response
    {
        $db = ($this->connect)();
        $today = $db->query('SELECT CURRENT_DATE')->fetchColumn();
        $monthStart = substr($today, 0, 8) . '01';
        $chartStart = (new DateTimeImmutable($today))->modify('-' . (self::CHART_DAYS - 1) . ' days')->format('Y-m-d');

        $none = ['USD' => 0.0, 'LBP' => 0.0];
        $days = [];
        for ($i = 0; $i < self::CHART_DAYS; $i++) {
            $day = (new DateTimeImmutable($chartStart))->modify("+$i days")->format('Y-m-d');
            $days[$day] = $none;
        }

        $query = $db->prepare(
            'SELECT paid_on, paid_currency, SUM(paid_amount) AS total FROM payments
             WHERE paid_on BETWEEN ? AND ? GROUP BY paid_on, paid_currency',
        );
        $query->execute([min($monthStart, $chartStart), $today]);
        $month = $none;
        foreach ($query->fetchAll() as $row) {
            if (isset($days[$row['paid_on']])) {
                $days[$row['paid_on']][$row['paid_currency']] = (float) $row['total'];
            }
            if ($row['paid_on'] >= $monthStart) {
                $month[$row['paid_currency']] = round($month[$row['paid_currency']] + (float) $row['total'], 2);
            }
        }

        $query = $db->prepare(
            'SELECT COUNT(*) AS total,
                    COALESCE(SUM(created_at >= ?), 0) AS new_this_month,
                    COALESCE(SUM(EXISTS (SELECT 1 FROM subscriptions s WHERE s.member_id = m.id
                                         AND CURRENT_DATE BETWEEN s.starts_on AND s.ends_on)), 0) AS active
             FROM members m',
        );
        $query->execute([$monthStart]);

        $unpaid = FollowUpController::unpaid($db);
        $owed = $none;
        foreach ($unpaid as $member) {
            foreach ($member['balance'] as $currency => $amount) {
                $owed[$currency] = round($owed[$currency] + $amount, 2);
            }
        }

        $lastBackup = $this->backup->lastDay();
        $oldest = (new DateTimeImmutable($today))->modify('-' . self::BACKUP_OLD_DAYS . ' days')->format('Y-m-d');

        return Response::ok([
            'today' => $today,
            'backup' => ['last_day' => $lastBackup, 'is_old' => $lastBackup === null || $lastBackup < $oldest],
            'received_today' => $days[$today],
            'received_month' => $month,
            'days' => array_map(
                static fn (string $day, array $totals) => ['day' => $day] + $totals,
                array_keys($days),
                $days,
            ),
            'members' => array_map('intval', $query->fetch()),
            'ending_soon' => count(FollowUpController::endingBetween($db, 0, self::ENDING_SOON_DAYS, 'ASC')),
            'unpaid' => ['members' => count($unpaid), 'balance' => $owed],
        ]);
    }

    /**
     * Everything that happened on one day. Payments count on the day they were
     * made, members and subscriptions on the day they were entered.
     */
    public function daily(Request $request): Response
    {
        $input = new Input($request->query);
        $date = $input->date('date');
        $input->validate();
        $db = ($this->connect)();

        $payments = PaymentController::find($db, 'p.paid_on = ?', [$date]);
        $methods = [];
        foreach (['cash', 'card', 'transfer'] as $method) {
            $methods[$method] = ['USD' => 0.0, 'LBP' => 0.0];
        }
        $totals = ['USD' => 0.0, 'LBP' => 0.0];
        foreach ($payments as $payment) {
            $currency = $payment['paid_currency'];
            $method = &$methods[$payment['method']][$currency];
            $method = round($method + $payment['paid_amount'], 2);
            $totals[$currency] = round($totals[$currency] + $payment['paid_amount'], 2);
            unset($method);
        }

        $subscriptions = $db->prepare(
            'SELECT s.id, m.id AS member_id, m.name AS member_name, pl.name AS plan_name,
                    s.price, s.currency, s.starts_on, s.ends_on
             FROM subscriptions s
             JOIN members m ON m.id = s.member_id
             JOIN plans pl ON pl.id = s.plan_id
             WHERE s.created_at >= ? AND s.created_at < ? + INTERVAL 1 DAY ORDER BY s.id',
        );
        $subscriptions->execute([$date, $date]);

        $members = $db->prepare(
            'SELECT id, name, phone FROM members
             WHERE created_at >= ? AND created_at < ? + INTERVAL 1 DAY ORDER BY id',
        );
        $members->execute([$date, $date]);

        return Response::ok([
            'payments' => $payments,
            'methods' => $methods,
            'totals' => $totals,
            'new_subscriptions' => array_map(
                static fn (array $row) => Money::castRow($row, 'price'),
                $subscriptions->fetchAll(),
            ),
            'new_members' => $members->fetchAll(),
        ]);
    }
}
