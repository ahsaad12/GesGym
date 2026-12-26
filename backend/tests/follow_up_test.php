<?php

// Usage: php backend/tests/follow_up_test.php
// Set DB_HOST, DB_PORT, DB_USER or DB_PASSWORD to use another MySQL server.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/harness.php';

testApi(static function (): void {
    check('follow-up needs a login', call('GET', '/api/follow-up')['status'] === 401);
    login('admin@example.com', 'correct horse');

    $r = call('GET', '/api/follow-up');
    check('empty gym has empty lists', $r['body'] === ['expiring' => [], 'expired' => [], 'unpaid' => []]);

    $plan = static fn (int $days, float|int $price, string $currency) => call('POST', '/api/plans', [
        'name' => "$days days", 'price' => $price, 'currency' => $currency,
        'duration_count' => $days, 'duration_unit' => 'day', 'is_active' => true,
    ])['body']['id'];
    $free = $plan(10, 0, 'USD');
    $usd = $plan(10, 20.5, 'USD');
    $lbp = $plan(10, 1_000_000, 'LBP');
    $dayPass = $plan(1, 0, 'USD');

    // The database's own date, which the API compares with.
    $today = new DateTimeImmutable(Database::connect(Config::load())->query('SELECT CURRENT_DATE')->fetchColumn());
    $member = static fn (string $name) => call('POST', '/api/members', ['name' => $name, 'phone' => '1'])['body']['id'];
    /** Adds a subscription whose last day is $lastDay days from today. */
    $subscribe = static fn (int $id, int $planId, int $lastDay, int $length = 10) => call('POST', "/api/members/$id/subscriptions", [
        'plan_id' => $planId,
        'starts_on' => $today->modify(sprintf('%+d days', $lastDay - $length + 1))->format('Y-m-d'),
    ])['body']['id'];

    foreach (['Today' => 0, 'Week' => 7, 'Later' => 8, 'Yesterday' => -1, 'Month' => -30, 'Old' => -31] as $name => $lastDay) {
        $subscribe($member($name), $free, $lastDay);
    }
    $renewed = $member('Renewed');
    $subscribe($renewed, $free, 2);
    $subscribe($renewed, $free, 40);
    $visitor = $member('Visitor');
    $subscribe($visitor, $dayPass, 0, 1);
    $lapsed = $member('Lapsed with day pass');
    $subscribe($lapsed, $free, -3);
    $subscribe($lapsed, $dayPass, 0, 1);

    $names = static fn (string $list, string $query = '') => array_column(call('GET', "/api/follow-up$query")['body'][$list], 'name');
    check('expiring includes today and day 7, soonest first', $names('expiring') === ['Today', 'Week']);
    check('expired covers 30 days, latest first', $names('expired') === ['Yesterday', 'Lapsed with day pass', 'Month']);
    check('days can be changed', $names('expiring', '?days=8') === ['Today', 'Week', 'Later']);
    check('odd days fall back to 7', $names('expiring', '?days[]=x') === ['Today', 'Week'] && $names('expiring', '?days=-5') === ['Today', 'Week']);
    check('days left are counted', array_column(call('GET', '/api/follow-up')['body']['expiring'], 'days_left') === [0, 7]);

    $debtor = $member('Debtor');
    $first = $subscribe($debtor, $usd, -50);
    $subscribe($debtor, $usd, 60);
    $subscribe($debtor, $lbp, 60);
    $older = $member('Older debtor');
    $subscribe($older, $lbp, -100);
    $pay = static fn (int $id, float $amount) => call('POST', "/api/subscriptions/$id/payments", [
        'amount' => $amount, 'currency' => 'USD', 'method' => 'cash', 'paid_on' => $today->format('Y-m-d'),
    ]);
    $pay($first, 0.5);
    $unpaid = call('GET', '/api/follow-up')['body']['unpaid'];
    check('only debtors are listed, oldest debt first', array_column($unpaid, 'name') === ['Older debtor', 'Debtor']);
    check('debts are added per currency', $unpaid[1]['balance'] === ['USD' => 40.5, 'LBP' => 1_000_000]);
    check('since is the oldest unpaid subscription', $unpaid[1]['since'] === $today->modify('-59 days')->format('Y-m-d'));
    $pay($first, 20);
    $unpaid = call('GET', '/api/follow-up')['body']['unpaid'];
    check('paid subscriptions no longer count', $unpaid[1]['balance']['USD'] === 20.5 && $unpaid[1]['since'] === $today->modify('+51 days')->format('Y-m-d'));
});
