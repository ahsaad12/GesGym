<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use App\Models\Subscription;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class PaymentTest extends TestCase
{
    use RefreshDatabase;

    private Member $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
        $this->member = Member::factory()->create(['name' => 'سارة', 'phone' => '0999']);
    }

    private function debt(float $price, string $currency = 'USD', string $plan = 'Monthly', ?Member $member = null): Subscription
    {
        return $this->subscribe($member ?? $this->member, '2023-02-01', '2023-02-28', Plan::factory()->create([
            'name' => $plan, 'price' => $price, 'currency' => $currency,
        ]));
    }

    private function send(Subscription $subscription, float|int $amount, string $currency = 'USD', ?int $rate = null): TestResponse
    {
        return $this->postJson("/api/subscriptions/$subscription->id/payments", [
            'amount' => $amount, 'currency' => $currency, 'exchange_rate' => $rate, 'method' => 'cash', 'paid_on' => '2023-02-01',
        ]);
    }

    private function paid(Subscription $subscription): float
    {
        return (float) $subscription->payments()->sum('amount');
    }

    public function test_never_takes_more_than_is_owed(): void
    {
        $debt = $this->debt(30.10);
        $this->send($debt, 10.05)->assertCreated()->assertJson(['data' => [
            'member_id' => $this->member->id, 'member_name' => 'سارة', 'member_phone' => '0999', 'plan_name' => 'Monthly',
            'starts_on' => '2023-02-01', 'ends_on' => '2023-02-28', 'amount' => 10.05, 'currency' => 'USD',
            'paid_amount' => 10.05, 'paid_currency' => 'USD', 'exchange_rate' => null, 'subscription_due' => 20.05,
            'method' => 'cash', 'paid_on' => '2023-02-01', 'recorded_by' => 'Test Admin',
        ]]);
        $this->send($debt, 20.06)->assertUnprocessable()
            ->assertJson(['code' => 'overpaid', 'params' => ['amount' => 20.05, 'currency' => 'USD']]);
        $this->send($debt, 0)->assertOnlyJsonValidationErrors('amount');
        $this->send($debt, 20.05)->assertCreated()->assertJsonPath('data.subscription_due', 0);
        $this->postJson('/api/subscriptions/999/payments')->assertNotFound();
    }

    public function test_a_dollar_debt_can_be_paid_in_pounds(): void
    {
        $debt = $this->debt(30.10);
        $this->send($debt, 100_000, 'LBP')->assertOnlyJsonValidationErrors('exchange_rate');
        $this->send($debt, 1000.5, 'LBP', 89_500)->assertOnlyJsonValidationErrors('amount');
        $this->send($debt, 2_693_951, 'LBP', 89_500)
            ->assertJson(['code' => 'overpaid', 'params' => ['amount' => 2_693_950, 'currency' => 'LBP']]);
        $this->send($debt, 100, 'LBP', 89_500)->assertJsonPath('code', 'payment_too_small');
        $this->send($debt, 895_000, 'LBP', 89_500)->assertCreated()->assertJsonPath('data.amount', 10);
        $this->send($debt, 20.1)->assertCreated();
        $this->assertSame(30.1, $this->paid($debt));
        $this->getJson("/api/members/{$this->member->id}")->assertJsonPath('last_exchange_rate', 89_500);
    }

    public function test_a_pound_debt_can_be_paid_in_dollars(): void
    {
        $debt = $this->debt(2_000_000, 'LBP');
        $this->send($debt, 22.36, 'USD', 89_500)->assertJsonPath('code', 'overpaid');
        $this->send($debt, 22.35, 'USD', 89_500)->assertCreated();
        $this->assertSame(2_000_000.0, $this->paid($debt));
    }

    public function test_lists_a_period_and_totals_each_currency(): void
    {
        $dollars = $this->debt(100, plan: 'VIP');
        $pounds = $this->debt(5_000_000, 'LBP', member: Member::factory()->create(['name' => 'Omar']));
        $this->pay($dollars, 10.1, '2024-01-01');
        $this->pay($dollars, 20.2, '2024-01-31', ['method' => 'card']);
        $this->pay($pounds, 900_000, '2024-01-15');
        $this->pay($pounds, 1, '2024-02-01');
        $list = fn (string $query = '') => $this->getJson("/api/payments?from=2024-01-01&to=2024-01-31&$query")->assertOk();

        $list('per_page=2')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.*.paid_on', ['2024-01-31', '2024-01-15'])
            ->assertJsonPath('totals', ['USD' => 30.3, 'LBP' => 900_000])
            ->assertJsonPath('filters.plans.*.name', ['Monthly', 'VIP'])
            ->assertJsonPath('filters.recorders.*.name', ['Test Admin']);
        $list('method=cash')->assertJsonPath('totals', ['USD' => 10.1, 'LBP' => 900_000]);
        $list("plan_id=$dollars->plan_id")->assertJsonPath('totals', ['USD' => 30.3, 'LBP' => 0]);
        $list('search=omar')->assertJsonPath('totals', ['USD' => 0, 'LBP' => 900_000]);
        $list('sort=-USD')->assertJsonPath('data.*.paid_amount', [20.2, 10.1, 900_000]);
        $list('sort=member_name')->assertJsonPath('data.0.member_name', 'Omar');
        $this->getJson('/api/payments')->assertOnlyJsonValidationErrors(['from', 'to']);

        $csv = $this->get('/api/payments/export?from=2024-01-01&to=2024-01-31&method=cash&sort=paid_on&lang=en')
            ->assertDownload('payments.csv')->streamedContent();
        $this->assertSame([
            "\u{FEFF}Date,Member,Plan,Method,\"Recorded by\",\"Amount (USD)\",\"Amount (LBP)\"",
            '2024-01-01,سارة,VIP,Cash,"Test Admin",10.1,',
            '2024-01-15,Omar,Monthly,Cash,"Test Admin",,900000',
        ], explode("\r\n", trim($csv)));
    }

    public function test_a_deleted_payment_is_owed_again(): void
    {
        $debt = $this->debt(30);
        $payment = $this->pay($debt, 30, '2023-02-01');
        $this->deleteJson("/api/payments/$payment->id")->assertNoContent();
        $this->send($debt, 30)->assertCreated();
    }
}
