<?php

// Usage: php backend/tests/gym_test.php
// Set DB_HOST, DB_PORT, DB_USER or DB_PASSWORD to use another MySQL server.

declare(strict_types=1);

require __DIR__ . '/harness.php';

testApi(static function (): void {
    foreach ([['GET', '/api/members'], ['GET', '/api/plans'], ['GET', '/api/payments'], ['DELETE', '/api/payments/1']] as [$method, $path]) {
        check("$method $path needs a login", call($method, $path)['status'] === 401);
    }
    login('admin@example.com', 'correct horse');

    // Members
    $r = call('POST', '/api/members', ['name' => ' ', 'email' => 'bad', 'birth_date' => '2001-02-30']);
    check('invalid member is 422 per field', $r['status'] === 422 && array_keys($r['body']['error']['fields']) === ['name', 'phone', 'email', 'birth_date']);
    $sara = ['name' => 'سارة Haddad', 'phone' => '0911', 'email' => 'Sara@Example.com', 'birth_date' => '2000-02-29', 'notes' => ''];
    $id = call('POST', '/api/members', $sara)['body']['id'];
    $other = call('POST', '/api/members', ['name' => 'Omar 100%', 'phone' => '0922'])['body']['id'];
    $member = call('GET', "/api/members/$id")['body']['member'];
    check('member is stored', $member['name'] === $sara['name'] && $member['email'] === 'sara@example.com' && $member['notes'] === null);
    check('member can be updated', call('PUT', "/api/members/$id", ['phone' => '0999'] + $sara)['status'] === 200
        && call('GET', "/api/members/$id")['body']['member']['phone'] === '0999');
    check('unchanged update is not a 404', call('PUT', "/api/members/$id", ['phone' => '0999'] + $sara)['status'] === 200);
    check('unknown member is 404', call('GET', '/api/members/999')['status'] === 404 && call('PUT', '/api/members/999', $sara)['status'] === 404);
    check('search finds by name', array_column(call('GET', '/api/members?search=haddad')['body']['items'], 'id') === [$id]);
    check('search treats % literally', array_column(call('GET', '/api/members?search=%25')['body']['items'], 'id') === [$other]);
    check('page 2 is empty', call('GET', '/api/members?page=2')['body'] === ['items' => [], 'total' => 2, 'page_size' => 25]);
    check('odd query values are handled', count(call('GET', '/api/members?page[]=x')['body']['items']) === 2 && call('GET', '/api/members?search[]=x')['status'] === 422);

    // Plans
    $plan = ['name' => 'Monthly', 'price' => 30.10, 'currency' => 'USD', 'duration_count' => 1, 'duration_unit' => 'month', 'is_active' => true];
    $monthly = call('POST', '/api/plans', $plan)['body']['id'];
    $day = call('POST', '/api/plans', ['name' => 'Day pass', 'price' => 5, 'duration_unit' => 'day'] + $plan)['body']['id'];
    check('plans are listed', array_column(call('GET', '/api/plans')['body']['items'], 'price') === [5, 30.1]);
    foreach (['price' => -1, 'currency' => 'EUR', 'duration_count' => 0, 'duration_unit' => 'year', 'is_active' => 1] as $field => $bad) {
        check("bad plan $field is 422", call('POST', '/api/plans', [$field => $bad] + $plan)['status'] === 422);
    }
    check('three decimals are 422', call('POST', '/api/plans', ['price' => 1.005] + $plan)['status'] === 422);

    // Subscriptions
    $subscribe = fn (int $planId, string $from) => call('POST', "/api/members/$id/subscriptions", ['plan_id' => $planId, 'starts_on' => $from]);
    $subscriptions = fn () => array_column(call('GET', "/api/members/$id")['body']['member']['subscriptions'], null, 'id');
    $today = date('Y-m-d');
    $jan = $subscribe($monthly, '2023-01-31')['body']['id'];
    $mid = $subscribe($monthly, '2023-03-15')['body']['id'];
    $now = $subscribe($day, $today)['body']['id'];
    $s = $subscriptions();
    check('month end stays in range', $s[$jan]['ends_on'] === '2023-02-27' && $s[$jan]['status'] === 'expired');
    check('a month ends the day before', $s[$mid]['ends_on'] === '2023-04-14');
    check('a day pass lasts one day', $s[$now]['ends_on'] === $today && $s[$now]['status'] === 'active');
    call('PUT', "/api/plans/$monthly", ['price' => 99, 'is_active' => false] + $plan);
    check('price change keeps old debts', $subscriptions()[$jan]['price'] === 30.1);
    check('retired plan cannot be sold', $subscribe($monthly, $today)['status'] === 422);
    check('used plan cannot be deleted', call('DELETE', "/api/plans/$monthly")['status'] === 409);
    $row = call('GET', '/api/members?search=haddad')['body']['items'][0];
    check('list shows status and balance', $row['is_active'] === true && $row['ends_on'] === $today && $row['balance'] === ['USD' => 65.2, 'LBP' => 0]);

    // Payments
    $pay = fn (int $subscription, mixed $amount, string $on = '2023-02-01', string $currency = 'USD', ?int $rate = null) => call('POST', "/api/subscriptions/$subscription/payments", ['amount' => $amount, 'currency' => $currency, 'exchange_rate' => $rate, 'method' => 'cash', 'paid_on' => $on]);
    check('partial payment is accepted', ($first = $pay($jan, 10.05))['status'] === 200);
    $receipt = $first['body']['payment'];
    check('payment comes back with its receipt details', $receipt['id'] === $first['body']['id'] && $receipt['member_phone'] === '0999' && $receipt['starts_on'] === '2023-01-31' && $receipt['subscription_due'] === 20.05);
    check('overpaying is refused', $pay($jan, 20.06)['status'] === 422);
    check('exact remainder is accepted', $pay($jan, 20.05, '2023-02-28')['status'] === 200);
    check('zero is refused', $pay($mid, 0)['status'] === 422);
    check('unknown subscription is 404', $pay(999, 1)['status'] === 404);
    $r = call('GET', '/api/payments?from=2023-02-01&to=2023-02-28')['body'];
    check('range includes both ends', count($r['items']) === 2 && $r['totals'] === ['USD' => 30.1, 'LBP' => 0] && $r['items'][0]['recorded_by'] === 'Test Admin');
    check('range excludes other days', call('GET', '/api/payments?from=2023-02-02&to=2023-02-27')['body']['items'] === []);
    check('range is required', call('GET', '/api/payments')['status'] === 422);

    // Two currencies
    check('LBP must be whole', call('POST', '/api/plans', ['currency' => 'LBP', 'price' => 1000.5] + $plan)['status'] === 422);
    check('a rate is needed to convert', array_keys($pay($mid, 100000, '2024-01-01', 'LBP')['body']['error']['fields']) === ['exchange_rate']);
    $r = $pay($mid, 2_693_951, '2024-01-01', 'LBP', 89500);
    check('overpaying in LBP is refused in LBP', $r['body']['error']['code'] === 'overpaid' && $r['body']['error']['params'] === ['amount' => 2_693_950, 'currency' => 'LBP']);
    check('too small to count is refused', $pay($mid, 100, '2024-01-01', 'LBP', 89500)['body']['error']['code'] === 'payment_too_small');
    check('USD debt is paid in LBP', $pay($mid, 895_000, '2024-01-01', 'LBP', 89500)['status'] === 200 && $subscriptions()[$mid]['paid'] === 10);
    check('and the rest in USD', $pay($mid, 20.1, '2024-01-01')['status'] === 200 && $subscriptions()[$mid]['paid'] === 30.1);
    $r = call('GET', '/api/payments?from=2024-01-01&to=2024-01-01')['body'];
    check('totals keep currencies apart', $r['totals'] === ['USD' => 20.1, 'LBP' => 895_000]);
    $pounds = call('POST', '/api/plans', ['currency' => 'LBP', 'price' => 2_000_000] + $plan)['body']['id'];
    $lbp = $subscribe($pounds, '2024-02-01')['body']['id'];
    check('large LBP prices are stored', $subscriptions()[$lbp]['price'] === 2_000_000 && $subscriptions()[$lbp]['currency'] === 'LBP');
    // 2,000,000 / 89,500 = 22.346..., so 22.34 is short and 22.35 settles it exactly.
    check('LBP debt is refused above the rounded-up USD', $pay($lbp, 22.36, '2024-02-01', 'USD', 89500)['status'] === 422);
    check('rounded-up USD settles an LBP debt', $pay($lbp, 22.35, '2024-02-01', 'USD', 89500)['status'] === 200 && $subscriptions()[$lbp]['paid'] === 2_000_000);
    check('last rate is remembered', call('GET', "/api/members/$id")['body']['last_exchange_rate'] === 89500);
    foreach (call('GET', '/api/payments?from=2024-01-01&to=2024-02-28')['body']['items'] as $payment) {
        call('DELETE', "/api/payments/{$payment['id']}");
    }

    check('paid subscription cannot be deleted', call('DELETE', "/api/subscriptions/$jan")['status'] === 409);
    check('payment can be deleted', call('DELETE', "/api/payments/{$first['body']['id']}")['status'] === 200 && $subscriptions()[$jan]['paid'] === 20.05);
    check('unpaid subscription can be deleted', call('DELETE', "/api/subscriptions/$mid")['status'] === 200);
    check('member with history cannot be deleted', call('DELETE', "/api/members/$id")['status'] === 409);
    check('member without history can be deleted', call('DELETE', "/api/members/$other")['status'] === 200);
});
