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

        // Money received, kept apart by currency.
        $totals = ['USD' => 0, 'LBP' => 0];
        foreach ($items as $item) {
            $totals[$item['paid_currency']] += $item['paid_amount'];
        }

        return Response::ok([
            'items' => $items,
            'totals' => array_map(static fn (float|int $total) => round($total, 2), $totals),
        ]);
    }

    public function create(Request $request, int $subscriptionId): Response
    {
        $input = new Input($request->json());
        [$paid, $paidCurrency] = $input->money('amount', 'currency', 1);
        $rate = $input->optionalInteger('exchange_rate', 1, Currency::MAX_RATE);
        $method = $input->choice('method', ['cash', 'card', 'transfer']);
        $paidOn = $input->date('paid_on');
        $input->validate();

        $db = ($this->connect)();
        $db->beginTransaction();
        try {
            // The lock makes simultaneous payments wait, so they cannot overpay together.
            $query = $db->prepare('SELECT price, currency FROM subscriptions WHERE id = ? FOR UPDATE');
            $query->execute([$subscriptionId]);
            $subscription = $query->fetch() ?: throw new HttpException(404, 'not_found', 'Subscription not found.');
            $currency = $subscription['currency'];

            if ($currency === $paidCurrency) {
                $rate = null;
            } elseif ($rate === null) {
                throw new HttpException(422, 'invalid_input', 'An exchange rate is needed.', [
                    'exchange_rate' => 'Exchange rate is required.',
                ]);
            }

            $query = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM payments WHERE subscription_id = ?');
            $query->execute([$subscriptionId]);
            $due = Money::toCents($subscription['price']) - Money::toCents($query->fetchColumn());

            $dueInPaidCurrency = Currency::cover($due, $currency, $paidCurrency, $rate);
            if ($paid > $dueInPaidCurrency) {
                $amount = Money::toDecimal($dueInPaidCurrency);
                throw new HttpException(
                    422,
                    'overpaid',
                    "Only $amount $paidCurrency is still due.",
                    params: ['amount' => (float) $amount, 'currency' => $paidCurrency],
                );
            }

            // Paying the rounded-up total settles the debt exactly, never more.
            $credited = min($due, Currency::convert($paid, $paidCurrency, $currency, $rate));
            if ($credited < 1) {
                throw new HttpException(422, 'payment_too_small', 'This payment is worth less than one cent.');
            }

            $db->prepare('INSERT INTO payments (subscription_id, amount, paid_amount, paid_currency, exchange_rate,
                                                method, paid_on, recorded_by)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([
                    $subscriptionId,
                    Money::toDecimal($credited),
                    Money::toDecimal($paid),
                    $paidCurrency,
                    $rate,
                    $method,
                    $paidOn,
                    $this->session->userId(),
                ]);
            $id = (int) $db->lastInsertId();
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }

        // Returned in full, so the client can offer a receipt.
        return Response::ok(['id' => $id, 'payment' => self::find($db, 'p.id = ?', [$id])[0]]);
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
            "SELECT p.id, p.amount, s.currency, p.paid_amount, p.paid_currency, p.exchange_rate, p.method, p.paid_on,
                    m.id AS member_id, m.name AS member_name, m.phone AS member_phone,
                    pl.name AS plan_name, s.starts_on, s.ends_on,
                    s.price - (SELECT SUM(other.amount) FROM payments other
                               WHERE other.subscription_id = s.id) AS subscription_due, u.name AS recorded_by
             FROM payments p
             JOIN subscriptions s ON s.id = p.subscription_id
             JOIN members m ON m.id = s.member_id
             JOIN plans pl ON pl.id = s.plan_id
             LEFT JOIN users u ON u.id = p.recorded_by
             WHERE $where ORDER BY p.paid_on DESC, p.id DESC",
        );
        $query->execute($params);

        return array_map(static fn (array $row) => Money::castRow($row, 'amount', 'paid_amount', 'subscription_due'), $query->fetchAll());
    }
}
