<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;

final class MemberController
{
    private const PAGE_SIZE = 25;

    /** @param Closure(): PDO $connect */
    public function __construct(private readonly Closure $connect)
    {
    }

    public function list(Request $request): Response
    {
        $input = new Input($request->query);
        $search = $input->optionalText('search', 100) ?? '';
        $input->validate();
        $page = filter_var($request->query['page'] ?? 1, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1, 'max_range' => 1_000_000, 'default' => 1],
        ]);

        $like = '%' . addcslashes($search, '%_\\') . '%';
        $where = 'm.name LIKE ? OR m.phone LIKE ? OR m.email LIKE ?';
        $db = ($this->connect)();

        $count = $db->prepare("SELECT COUNT(*) FROM members m WHERE $where");
        $count->execute([$like, $like, $like]);

        $query = $db->prepare(
            "SELECT m.id, m.name, m.phone, m.email,
                    (SELECT MAX(s.ends_on) FROM subscriptions s WHERE s.member_id = m.id) AS ends_on,
                    EXISTS (SELECT 1 FROM subscriptions s WHERE s.member_id = m.id
                            AND CURRENT_DATE BETWEEN s.starts_on AND s.ends_on) AS is_active,
                    (SELECT COALESCE(SUM(s.price), 0) FROM subscriptions s WHERE s.member_id = m.id)
                    - (SELECT COALESCE(SUM(p.amount), 0) FROM payments p
                       JOIN subscriptions s ON s.id = p.subscription_id WHERE s.member_id = m.id) AS balance
             FROM members m WHERE $where ORDER BY m.name, m.id LIMIT ? OFFSET ?",
        );
        $query->execute([$like, $like, $like, self::PAGE_SIZE, ($page - 1) * self::PAGE_SIZE]);

        $items = array_map(
            static fn (array $row) => ['is_active' => (bool) $row['is_active']] + Money::castRow($row, 'balance'),
            $query->fetchAll(),
        );

        return Response::ok(['items' => $items, 'total' => $count->fetchColumn(), 'page_size' => self::PAGE_SIZE]);
    }

    /** One member with their subscriptions and payments. */
    public function show(Request $request, int $id): Response
    {
        $db = ($this->connect)();
        $query = $db->prepare('SELECT id, name, phone, email, birth_date, notes FROM members WHERE id = ?');
        $query->execute([$id]);
        $member = $query->fetch() ?: throw new HttpException(404, 'Member not found.');

        $query = $db->prepare(
            "SELECT s.id, pl.name AS plan_name, s.price, s.starts_on, s.ends_on,
                    (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.subscription_id = s.id) AS paid,
                    CASE WHEN CURRENT_DATE < s.starts_on THEN 'upcoming'
                         WHEN CURRENT_DATE > s.ends_on THEN 'expired'
                         ELSE 'active' END AS status
             FROM subscriptions s JOIN plans pl ON pl.id = s.plan_id
             WHERE s.member_id = ? ORDER BY s.starts_on DESC, s.id DESC",
        );
        $query->execute([$id]);
        $member['subscriptions'] = array_map(
            static fn (array $row) => Money::castRow($row, 'price', 'paid'),
            $query->fetchAll(),
        );
        $member['payments'] = PaymentController::find($db, 's.member_id = ?', [$id]);

        return Response::ok(['member' => $member]);
    }

    public function create(Request $request): Response
    {
        $values = $this->values($request);
        $db = ($this->connect)();
        $db->prepare('INSERT INTO members (name, phone, email, birth_date, notes) VALUES (?, ?, ?, ?, ?)')
            ->execute($values);

        return Response::ok(['id' => (int) $db->lastInsertId()]);
    }

    public function update(Request $request, int $id): Response
    {
        $values = $this->values($request);
        $db = ($this->connect)();
        Database::requireRow($db, 'members', $id, 'Member');
        $db->prepare('UPDATE members SET name = ?, phone = ?, email = ?, birth_date = ?, notes = ? WHERE id = ?')
            ->execute([...$values, $id]);

        return Response::ok(['id' => $id]);
    }

    public function delete(Request $request, int $id): Response
    {
        Database::delete(
            ($this->connect)(),
            'members',
            $id,
            'Member',
            'This member has subscriptions, so their history must be kept.',
        );

        return Response::ok(['id' => $id]);
    }

    private function values(Request $request): array
    {
        $input = new Input($request->json());
        $values = [
            $input->text('name', 100),
            $input->text('phone', 30),
            $input->optionalEmail('email'),
            $input->optionalDate('birth_date'),
            $input->optionalText('notes', 1000),
        ];
        $input->validate();

        return $values;
    }
}
