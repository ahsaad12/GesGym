<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    private const NONE = ['USD' => 0, 'LBP' => 0];

    protected function setUp(): void
    {
        parent::setUp();
        config(['gym.backup_dir' => storage_path('framework/testing/no-backups')]);
        // Payments of 13 and 14 days ago are in the same month.
        $this->travelTo('2026-05-20 10:00');
        $this->signIn();
    }

    public function test_an_empty_gym_has_an_empty_dashboard(): void
    {
        $data = $this->getJson('/api/dashboard')->assertOk()->assertJson(['data' => [
            'today' => '2026-05-20',
            'backup' => ['last_day' => null, 'is_old' => true],
            'received_today' => self::NONE,
            'received_month' => self::NONE,
            'members' => ['total' => 0, 'active' => 0, 'new_this_month' => 0],
            'ending_soon' => 0,
            'unpaid' => ['members' => 0, 'balance' => self::NONE],
        ]])->json('data.days');
        $this->assertCount(14, $data);
        $this->assertSame(['2026-05-07', '2026-05-20'], [$data[0]['day'], $data[13]['day']]);
    }

    public function test_sums_up_the_gym_and_the_day(): void
    {
        $plan = Plan::factory()->create(['price' => 100, 'name' => 'Week']);
        $member = fn (string $name, string $created) => Member::factory()->create(['name' => $name, 'created_at' => $created]);
        $active = $this->subscribe($member('Active', '2026-05-20 00:00:00'), '2026-05-20', '2026-05-26', $plan);
        $old = $this->subscribe($member('Old', '2026-05-19 23:59:59'), '2026-03-21', '2026-03-27', $plan);
        $old->created_at = '2026-05-19 12:00:00';
        $old->save();
        $member('No subscription', '2026-04-30 23:59:59');

        $this->pay($active, 10.1, '2026-05-20');
        $this->pay($active, 20.2, '2026-05-20');
        $this->pay($active, 5, '2026-05-20', ['method' => 'card']);
        $this->pay($active, 1_000_000, '2026-05-20', ['currency' => 'LBP', 'exchange_rate' => 100_000]);
        $this->pay($old, 7, '2026-05-07');
        $this->pay($old, 8, '2026-05-06');
        $this->pay($old, 9, '2026-05-21');
        $this->pay($old, 1, '2026-04-30');

        $days = $this->getJson('/api/dashboard')->assertOk()->assertJson(['data' => [
            'received_today' => ['USD' => 35.3, 'LBP' => 1_000_000],
            'received_month' => ['USD' => 50.3, 'LBP' => 1_000_000],
            'members' => ['total' => 3, 'active' => 1, 'new_this_month' => 2],
            'ending_soon' => 1,
            'unpaid' => ['members' => 2, 'balance' => ['USD' => 129.7, 'LBP' => 0]],
        ]])->json('data.days');
        $this->assertEquals(7, $days[0]['USD']);
        $this->assertEquals(35.3, $days[13]['USD']);
        $this->assertEquals(42.3, round(array_sum(array_column($days, 'USD')), 2));

        $this->getJson('/api/reports/daily?date=2026-05-20')->assertOk()
            ->assertJson(['data' => [
                'methods' => ['cash' => ['USD' => 30.3, 'LBP' => 1_000_000], 'card' => ['USD' => 5, 'LBP' => 0], 'transfer' => self::NONE],
                'totals' => ['USD' => 35.3, 'LBP' => 1_000_000],
                'new_subscriptions' => [['id' => $active->id, 'member_name' => 'Active', 'plan_name' => 'Week', 'price' => 100]],
            ]])
            ->assertJsonCount(4, 'data.payments')
            ->assertJsonPath('data.new_subscriptions.*.id', [$active->id])
            ->assertJsonPath('data.new_members.*.name', ['Active']);
        $this->getJson('/api/reports/daily?date=2026-05-19')
            ->assertJsonPath('data.payments', [])
            ->assertJsonPath('data.new_subscriptions.*.id', [$old->id])
            ->assertJsonPath('data.new_members.*.name', ['Old']);
        $this->getJson('/api/reports/daily?date=2026-02-30')->assertOnlyJsonValidationErrors('date');
    }
}
