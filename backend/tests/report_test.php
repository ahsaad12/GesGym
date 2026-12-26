<?php

// Usage: php backend/tests/report_test.php
// Set DB_HOST, DB_PORT, DB_USER or DB_PASSWORD to use another MySQL server.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/harness.php';

testApi(static function (): void {
    check('dashboard needs a login', call('GET', '/api/dashboard')['status'] === 401);
    check('daily report needs a login', call('GET', '/api/reports/daily')['status'] === 401);
    login('admin@example.com', 'correct horse');

    $db = Database::connect(Config::load());
    $today = $db->query('SELECT CURRENT_DATE')->fetchColumn();
    $day = static fn (string $change) => (new DateTimeImmutable($today))->modify($change)->format('Y-m-d');
    $none = ['USD' => 0, 'LBP' => 0];

    $r = call('GET', '/api/dashboard')['body'];
    check('empty gym has an empty dashboard', $r['received_today'] === $none && $r['members'] === ['total' => 0, 'new_this_month' => 0, 'active' => 0] && $r['ending_soon'] === 0 && $r['unpaid'] === ['members' => 0, 'balance' => $none]);
    check('chart has 14 days up to today', count($r['days']) === 14 && $r['days'][0]['day'] === $day('-13 days') && $r['days'][13]['day'] === $today && $r['today'] === $today);

    $plan = call('POST', '/api/plans', ['name' => 'Week', 'price' => 100, 'currency' => 'USD', 'duration_count' => 7, 'duration_unit' => 'day', 'is_active' => true])['body']['id'];
    $member = static fn (string $name) => call('POST', '/api/members', ['name' => $name, 'phone' => '1'])['body']['id'];
    $subscribe = static fn (int $id, string $from) => call('POST', "/api/members/$id/subscriptions", ['plan_id' => $plan, 'starts_on' => $from])['body']['id'];
    $pay = static fn (int $id, float|int $amount, string $on, string $method = 'cash', string $currency = 'USD') => call('POST', "/api/subscriptions/$id/payments", [
        'amount' => $amount, 'currency' => $currency, 'exchange_rate' => 100_000, 'method' => $method, 'paid_on' => $on,
    ]);
    $a = $subscribe($member('Active'), $today);
    $b = $subscribe($member('Old'), $day('-60 days'));
    $member('No subscription');

    $pay($a, 10.1, $today);
    $pay($a, 20.2, $today);
    $pay($a, 5, $today, 'card');
    $pay($a, 1_000_000, $today, 'cash', 'LBP');
    $pay($b, 7, $day('-13 days'));
    $pay($b, 8, $day('-14 days'));
    $pay($b, 9, $day('+1 day'));

    $r = call('GET', '/api/dashboard')['body'];
    check('today is added per currency', $r['received_today'] === ['USD' => 35.3, 'LBP' => 1_000_000]);
    check('chart covers exactly its days', $r['days'][0]['USD'] === 7 && $r['days'][13]['USD'] === 35.3 && round(array_sum(array_column($r['days'], 'USD')), 2) === 42.3);
    $expected = 35.3;
    foreach (['-13 days' => 7, '-14 days' => 8] as $change => $amount) {
        $expected += substr($day($change), 0, 7) === substr($today, 0, 7) ? $amount : 0;
    }
    check('month runs from the 1st to today', $r['received_month']['USD'] === round($expected, 2) || (float) $r['received_month']['USD'] === round($expected, 2));
    check('members are counted', $r['members'] === ['total' => 3, 'new_this_month' => 3, 'active' => 1]);
    check('ending soon matches follow-up', $r['ending_soon'] === count(call('GET', '/api/follow-up?days=7')['body']['expiring']) && $r['ending_soon'] === 1);
    check('debts are added up', $r['unpaid'] === ['members' => 2, 'balance' => ['USD' => 130.7, 'LBP' => 0]]);

    // Move one member and one subscription to yesterday.
    $db->exec("UPDATE members SET created_at = created_at - INTERVAL 1 DAY WHERE name = 'Old'");
    $db->exec("UPDATE subscriptions SET created_at = created_at - INTERVAL 1 DAY WHERE id = $b");
    $r = call('GET', "/api/reports/daily?date=$today")['body'];
    check('report totals each method', $r['methods'] === ['cash' => ['USD' => 30.3, 'LBP' => 1_000_000], 'card' => ['USD' => 5, 'LBP' => 0], 'transfer' => $none]);
    check('report totals the day', $r['totals'] === ['USD' => 35.3, 'LBP' => 1_000_000] && count($r['payments']) === 4);
    check('report lists new members', array_column($r['new_members'], 'name') === ['Active', 'No subscription']);
    check('report lists new subscriptions', array_column($r['new_subscriptions'], 'id') === [$a] && $r['new_subscriptions'][0]['price'] === 100);
    $r = call('GET', '/api/reports/daily?date=' . $day('-1 day'))['body'];
    check('yesterday has its own entries', array_column($r['new_members'], 'name') === ['Old'] && array_column($r['new_subscriptions'], 'id') === [$b] && $r['payments'] === []);
    check('a valid date is required', call('GET', '/api/reports/daily')['status'] === 422 && call('GET', '/api/reports/daily?date=2026-02-30')['status'] === 422);
});
