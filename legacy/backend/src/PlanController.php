<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;

final class PlanController
{
    /** @param Closure(): PDO $connect */
    public function __construct(private readonly Closure $connect)
    {
    }

    public function list(): Response
    {
        $rows = ($this->connect)()
            ->query('SELECT id, name, price, currency, duration_count, duration_unit, is_active FROM plans
                     ORDER BY is_active DESC, name, id')
            ->fetchAll();

        return Response::ok(['items' => array_map(
            static fn (array $row) => ['is_active' => (bool) $row['is_active']] + Money::castRow($row, 'price'),
            $rows,
        )]);
    }

    public function create(Request $request): Response
    {
        $values = $this->values($request);
        $db = ($this->connect)();
        $db->prepare('INSERT INTO plans (name, price, currency, duration_count, duration_unit, is_active) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute($values);

        return Response::ok(['id' => (int) $db->lastInsertId()]);
    }

    public function update(Request $request, int $id): Response
    {
        $values = $this->values($request);
        $db = ($this->connect)();
        Database::requireRow($db, 'plans', $id, 'Plan');
        $db->prepare('UPDATE plans SET name = ?, price = ?, currency = ?, duration_count = ?, duration_unit = ?, is_active = ?
                      WHERE id = ?')
            ->execute([...$values, $id]);

        return Response::ok(['id' => $id]);
    }

    public function delete(Request $request, int $id): Response
    {
        Database::delete(
            ($this->connect)(),
            'plans',
            $id,
            'Plan',
            'Members have used this plan. Mark it as not for sale instead.',
        );

        return Response::ok(['id' => $id]);
    }

    private function values(Request $request): array
    {
        $input = new Input($request->json());
        [$price, $currency] = $input->money('price', 'currency', 0);
        $values = [
            $input->text('name', 100),
            Money::toDecimal($price),
            $currency,
            $input->integer('duration_count', 1, 1000),
            $input->choice('duration_unit', ['day', 'month']),
            (int) $input->boolean('is_active'),
        ];
        $input->validate();

        return $values;
    }
}
