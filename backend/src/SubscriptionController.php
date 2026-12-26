<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;

final class SubscriptionController
{
    /** @param Closure(): PDO $connect */
    public function __construct(private readonly Closure $connect)
    {
    }

    public function create(Request $request, int $memberId): Response
    {
        $input = new Input($request->json());
        $planId = $input->integer('plan_id', 1, 999_999_999);
        $startsOn = $input->date('starts_on');
        $input->validate();

        $db = ($this->connect)();
        Database::requireRow($db, 'members', $memberId, 'Member');

        $query = $db->prepare('SELECT price, currency, duration_count, duration_unit FROM plans WHERE id = ? AND is_active');
        $query->execute([$planId]);
        $plan = $query->fetch() ?: throw new HttpException(422, 'plan_not_for_sale', 'This plan is not for sale.');

        // MySQL keeps month ends in range: one month from January 31 is February 28.
        // The unit comes from an ENUM column, so it is safe to place in the SQL.
        $db->prepare("INSERT INTO subscriptions (member_id, plan_id, price, currency, starts_on, ends_on)
                      VALUES (?, ?, ?, ?, ?, DATE_ADD(?, INTERVAL ? {$plan['duration_unit']}) - INTERVAL 1 DAY)")
            ->execute([$memberId, $planId, $plan['price'], $plan['currency'], $startsOn, $startsOn,
                $plan['duration_count']]);

        return Response::ok(['id' => (int) $db->lastInsertId()]);
    }

    public function delete(Request $request, int $id): Response
    {
        Database::delete(
            ($this->connect)(),
            'subscriptions',
            $id,
            'Subscription',
            'This subscription has payments. Delete them first.',
        );

        return Response::ok(['id' => $id]);
    }
}
