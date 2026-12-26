<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;

/** Members to contact: memberships to renew and debts to collect. */
final class FollowUpController
{
    private const EXPIRED_DAYS = 30;

    /** @param Closure(): PDO $connect */
    public function __construct(private readonly Closure $connect)
    {
    }

    public function show(Request $request): Response
    {
        $days = filter_var($request->query['days'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1, 'max_range' => 90],
        ]) ?: 7;
        $db = ($this->connect)();

        return Response::ok([
            'expiring' => self::endingBetween($db, 0, $days, 'ASC'),
            'expired' => self::endingBetween($db, -self::EXPIRED_DAYS, -1, 'DESC'),
            'unpaid' => self::unpaid($db),
        ]);
    }

    /**
     * Members whose last membership day is $from to $to days from today. Only
     * the latest one counts, so members who already renewed are left out. Day
     * passes are ignored: they are not meant to be renewed.
     */
    public static function endingBetween(PDO $db, int $from, int $to, string $order): array
    {
        $query = $db->prepare(
            "SELECT m.id, m.name, m.phone, s.ends_on, DATEDIFF(s.ends_on, CURRENT_DATE) AS days_left
             FROM members m
             JOIN (SELECT member_id, MAX(ends_on) AS ends_on FROM subscriptions
                   WHERE ends_on > starts_on GROUP BY member_id) s ON s.member_id = m.id
             WHERE s.ends_on BETWEEN CURRENT_DATE + INTERVAL ? DAY AND CURRENT_DATE + INTERVAL ? DAY
             ORDER BY s.ends_on $order, m.name, m.id",
        );
        $query->execute([$from, $to]);

        return $query->fetchAll();
    }

    /** Everyone who owes money, oldest debt first. */
    public static function unpaid(PDO $db): array
    {
        $rows = $db->query(
            "SELECT m.id, m.name, m.phone, MIN(d.starts_on) AS since,
                    SUM(CASE WHEN d.currency = 'USD' THEN d.due ELSE 0 END) AS balance_usd,
                    SUM(CASE WHEN d.currency = 'LBP' THEN d.due ELSE 0 END) AS balance_lbp
             FROM (SELECT s.member_id, s.currency, s.starts_on,
                          s.price - (SELECT COALESCE(SUM(p.amount), 0) FROM payments p
                                     WHERE p.subscription_id = s.id) AS due
                   FROM subscriptions s) d
             JOIN members m ON m.id = d.member_id
             WHERE d.due > 0
             GROUP BY m.id, m.name, m.phone
             ORDER BY since, m.name, m.id",
        )->fetchAll();

        return array_map(static fn (array $row) => [
            'id' => $row['id'],
            'name' => $row['name'],
            'phone' => $row['phone'],
            'since' => $row['since'],
            'balance' => ['USD' => (float) $row['balance_usd'], 'LBP' => (float) $row['balance_lbp']],
        ], $rows);
    }
}
