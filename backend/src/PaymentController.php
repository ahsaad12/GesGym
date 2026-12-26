<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;
use Throwable;

final class PaymentController
{
    /** @param Closure(): PDO $connect */
    public function __construct(
        private readonly Closure $connect,
        private readonly Session $session,
    ) {
    }

    /** Payments made from one date to another, both included. */
    public function list(Request $request): Response
    {
        $input = new Input($request->query);
        $from = $input->date('from');
        $to = $input->date('to');
        $input->validate();

        $items = self::find(($this->connect)(), 'p.paid_on BETWEEN ? AND ?', [$from, $to]);

        return Response::ok([
            'items' => $items,
            'total' => round(array_sum(array_column($items, 'amount')), 2),
        ]);
    }

    public function create(Request $request, int $subscriptionId): Response
    {
        $input = new Input($request->json());
        $cents = $input->cents('amount', 1);
        $method = $input->choice('method', ['cash', 'card', 'transfer']);
        $paidOn = $input->date('paid_on');
        $input->validate();

        $db = ($this->connect)();
        $db->beginTransaction();
        try {
            // The lock makes simultaneous payments wait, so they cannot overpay together.
            $query = $db->prepare('SELECT price FROM subscriptions WHERE id = ? FOR UPDATE');
            $query->execute([$subscriptionId]);
            $price = $query->fetchColumn();
            if ($price === false) {
                throw new HttpException(404, 'Subscription not found.');
            }

            $query = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM payments WHERE subscription_id = ?');
            $query->execute([$subscriptionId]);
            $due = Money::toCents($price) - Money::toCents($query->fetchColumn());
            if ($cents > $due) {
                throw new HttpException(422, 'Only ' . Money::toDecimal($due) . ' is still due.');
            }

            $db->prepare('INSERT INTO payments (subscription_id, amount, method, paid_on, recorded_by)
                          VALUES (?, ?, ?, ?, ?)')
                ->execute([$subscriptionId, Money::toDecimal($cents), $method, $paidOn, $this->session->userId()]);
            $id = (int) $db->lastInsertId();
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }

        return Response::ok(['id' => $id]);
    }

    public function delete(Request $request, int $id): Response
    {
        Database::delete(($this->connect)(), 'payments', $id, 'Payment', 'This payment is in use.');

        return Response::ok(['id' => $id]);
    }

    /** @param string $where trusted SQL; values go in $params */
    public static function find(PDO $db, string $where, array $params): array
    {
        $query = $db->prepare(
            "SELECT p.id, p.amount, p.method, p.paid_on, m.id AS member_id, m.name AS member_name,
                    pl.name AS plan_name, u.name AS recorded_by
             FROM payments p
             JOIN subscriptions s ON s.id = p.subscription_id
             JOIN members m ON m.id = s.member_id
             JOIN plans pl ON pl.id = s.plan_id
             LEFT JOIN users u ON u.id = p.recorded_by
             WHERE $where ORDER BY p.paid_on DESC, p.id DESC",
        );
        $query->execute($params);

        return array_map(static fn (array $row) => Money::castRow($row, 'amount'), $query->fetchAll());
    }
}
