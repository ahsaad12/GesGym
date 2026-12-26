<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use App\Models\User;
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

    public function test_lists_the_subscriptions_of_all_members(): void
    {
        $other = Member::factory()->create(['name' => 'أحمد']);
        $plan = Plan::factory()->create();
        $old = $this->subscribe($other, $this->day('-40 days'), $this->day('-10 days'), $plan);
        $this->pay($old, 30, $this->day());
        $now = $this->subscribe($this->member, $this->day('-1 day'), $this->day(), $plan);
        $this->pay($now, 10, $this->day());
        $next = $this->subscribe($this->member, $this->day('+1 day'), $this->day('+2 days'));

        $ids = fn (string $query) => $this->getJson("/api/subscriptions$query")->assertOk()->json('data.*.id');
        $this->assertSame([$next->id, $now->id, $old->id], $ids(''));
        $this->assertSame([$old->id, $now->id, $next->id], $ids('?sort=starts_on'));
        foreach (['active' => $now, 'upcoming' => $next, 'expired' => $old] as $status => $expected) {
            $this->assertSame([$expected->id], $ids("?status=$status"));
        }
        $this->assertSame([$next->id, $now->id], $ids('?payment=unpaid'));
        $this->assertSame([$old->id], $ids('?payment=paid'));
        $this->assertSame([$now->id, $old->id], $ids("?plan_id=$plan->id"));
        $this->assertSame([$old->id], $ids('?search='.urlencode('احمد')));
        $this->getJson("/api/subscriptions/$now->id")->assertOk()->assertJsonFragment([
            'member_name' => $this->member->name, 'price' => 30, 'paid' => 10, 'status' => 'active',
        ]);
    }

    public function test_changes_the_dates_and_price(): void
    {
        $subscription = $this->subscribe($this->member, '2026-01-01', '2026-01-31');
        $this->pay($subscription, 10.5, '2026-01-01');
        $save = fn (array $values) => $this->putJson("/api/subscriptions/$subscription->id", $values + [
            'starts_on' => '2026-01-03', 'ends_on' => '2026-02-10', 'price' => 25.5,
        ]);

        $save(['plan_id' => 999, 'currency' => 'LBP'])->assertOk()->assertJsonFragment([
            'starts_on' => '2026-01-03', 'ends_on' => '2026-02-10', 'price' => 25.5, 'currency' => 'USD',
            'plan_name' => 'Monthly',
        ]);
        $save(['price' => 10.49])->assertOnlyJsonValidationErrors('price');
        $save(['price' => 10.5])->assertOk();
        $save(['price' => 10.555])->assertOnlyJsonValidationErrors('price');
        $save(['ends_on' => '2026-01-02'])->assertOnlyJsonValidationErrors('ends_on');
        $save(['starts_on' => 'soon'])->assertJsonValidationErrors('starts_on');
        $subscription->update(['currency' => 'LBP']);
        $save(['price' => 25.5])->assertOnlyJsonValidationErrors('price');
    }

    public function test_private_classes_stay_inside_the_dates(): void
    {
        $coach = User::factory()->create(['role' => User::COACH]);
        $package = $this->subscribe($this->member, '2026-01-01', '2026-01-31');
        $package->update(['class_count' => 5, 'coach_id' => $coach->id]);
        foreach (['2026-01-05', '2026-01-20'] as $day) {
            $package->classes()->create(['held_on' => $day, 'recorded_by' => $coach->id]);
        }
        $save = fn (string $from, string $to) => $this->putJson("/api/subscriptions/$package->id", [
            'starts_on' => $from, 'ends_on' => $to, 'price' => 30,
        ]);
        $save('2026-01-06', '2026-01-31')->assertOnlyJsonValidationErrors('starts_on');
        $save('2026-01-05', '2026-01-19')->assertOnlyJsonValidationErrors('ends_on');
        $save('2026-01-05', '2026-01-20')->assertOk()->assertJsonPath('data.classes_done', 2);
    }
}
