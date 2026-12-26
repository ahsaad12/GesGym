<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FollowUpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
    }

    private function member(string $name): Member
    {
        return Member::factory()->create(['name' => $name]);
    }

    /** A free subscription whose last day is $lastDay days from today. */
    private function free(Member $member, int $lastDay, int $length = 10): void
    {
        $this->subscribe($member, $this->day(sprintf('%+d days', $lastDay - $length + 1)), $this->day(sprintf('%+d days', $lastDay)),
            Plan::factory()->create(['price' => 0]));
    }

    public function test_an_empty_gym_has_empty_lists(): void
    {
        $this->getJson('/api/follow-up')->assertExactJson(['data' => ['expiring' => [], 'expired' => [], 'unpaid' => []]]);
    }

    public function test_lists_memberships_to_renew(): void
    {
        foreach (['Today' => 0, 'Week' => 7, 'Later' => 8, 'Yesterday' => -1, 'Month' => -30, 'Old' => -31] as $name => $lastDay) {
            $this->free($this->member($name), $lastDay);
        }
        $renewed = $this->member('Renewed');
        $this->free($renewed, 2);
        $this->free($renewed, 40);
        $this->free($this->member('Visitor'), 0, length: 1);
        $lapsed = $this->member('Lapsed with day pass');
        $this->free($lapsed, -3);
        $this->free($lapsed, 0, length: 1);

        $this->getJson('/api/follow-up')->assertOk()
            ->assertJsonPath('data.expiring.*.name', ['Today', 'Week'])
            ->assertJsonPath('data.expiring.*.days_left', [0, 7])
            ->assertJsonPath('data.expired.*.name', ['Yesterday', 'Lapsed with day pass', 'Month'])
            ->assertJsonPath('data.expired.*.days_left', [-1, -3, -30])
            ->assertJsonPath('data.unpaid', []);
        $this->getJson('/api/follow-up?days=8')->assertJsonPath('data.expiring.*.name', ['Today', 'Week', 'Later']);
        $this->getJson('/api/follow-up?days=91')->assertOnlyJsonValidationErrors('days');
    }

    public function test_lists_debts_oldest_first(): void
    {
        $dollars = Plan::factory()->create(['price' => 20.5]);
        $pounds = Plan::factory()->create(['price' => 1_000_000, 'currency' => 'LBP']);
        $debtor = $this->member('Debtor');
        $first = $this->subscribe($debtor, $this->day('-59 days'), $this->day('-50 days'), $dollars);
        $this->subscribe($debtor, $this->day('+51 days'), $this->day('+60 days'), $dollars);
        $this->subscribe($debtor, $this->day('+51 days'), $this->day('+60 days'), $pounds);
        $this->subscribe($this->member('Older debtor'), $this->day('-109 days'), $this->day('-100 days'), $pounds);

        $this->pay($first, 0.5, $this->day());
        $this->getJson('/api/follow-up')
            ->assertJsonPath('data.unpaid.*.name', ['Older debtor', 'Debtor'])
            ->assertJsonPath('data.unpaid.1.balance', ['USD' => 40.5, 'LBP' => 1_000_000])
            ->assertJsonPath('data.unpaid.1.since', $this->day('-59 days'));

        $this->pay($first, 20, $this->day());
        $this->getJson('/api/follow-up')
            ->assertJsonPath('data.unpaid.1.balance.USD', 20.5)
            ->assertJsonPath('data.unpaid.1.since', $this->day('+51 days'));
    }
}
