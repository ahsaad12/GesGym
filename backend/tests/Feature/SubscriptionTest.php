<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class SubscriptionTest extends TestCase
{
    use RefreshDatabase;

    private Member $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
        $this->member = Member::factory()->create();
    }

    private function buy(Plan $plan, string $firstDay): TestResponse
    {
        return $this->postJson("/api/members/{$this->member->id}/subscriptions", ['plan_id' => $plan->id, 'starts_on' => $firstDay]);
    }

    #[TestWith([1, 'month', '2023-01-31', '2023-02-27'])]
    #[TestWith([1, 'month', '2023-03-15', '2023-04-14'])]
    #[TestWith([12, 'month', '2024-02-29', '2025-02-27'])]
    #[TestWith([1, 'day', '2023-03-15', '2023-03-15'])]
    #[TestWith([10, 'day', '2023-12-25', '2024-01-03'])]
    public function test_the_last_day_is_right(int $count, string $unit, string $firstDay, string $lastDay): void
    {
        $plan = Plan::factory()->create(['duration_count' => $count, 'duration_unit' => $unit]);
        $this->buy($plan, $firstDay)->assertCreated()->assertJsonPath('data.ends_on', $lastDay);
    }

    public function test_shows_the_state_and_keeps_the_old_price(): void
    {
        $plan = Plan::factory()->create(['price' => 30.10]);
        $this->buy($plan, $this->day())->assertJsonPath('data.status', 'active')->assertJsonPath('data.paid', 0);
        $this->buy($plan, $this->day('+1 day'))->assertJsonPath('data.status', 'upcoming');
        $this->buy($plan, $this->day('-60 days'))->assertJsonPath('data.status', 'expired');
        $plan->update(['price' => 99]);

        $this->getJson("/api/members/{$this->member->id}")
            ->assertJsonPath('data.subscriptions.*.status', ['upcoming', 'active', 'expired'])
            ->assertJsonPath('data.subscriptions.*.price', [30.1, 30.1, 30.1]);
    }

    public function test_only_plans_for_sale_can_be_bought(): void
    {
        $plan = Plan::factory()->create(['is_active' => false]);
        $this->buy($plan, '2026-01-01')->assertUnprocessable()->assertJsonPath('code', 'plan_not_for_sale');
        $this->buy($plan, '2026-02-30')->assertOnlyJsonValidationErrors('starts_on');
    }

    public function test_only_unpaid_subscriptions_can_be_deleted(): void
    {
        $subscription = $this->subscribe($this->member, '2026-01-01', '2026-01-31');
        $payment = $this->pay($subscription, 5, '2026-01-01');
        $this->deleteJson("/api/subscriptions/$subscription->id")->assertConflict()->assertJsonPath('code', 'in_use');
        $payment->delete();
        $this->deleteJson("/api/subscriptions/$subscription->id")->assertNoContent();
    }
}
