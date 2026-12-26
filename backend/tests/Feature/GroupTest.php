<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
    }

    /** @return array<string, int> the size of each group, in order */
    private function sizes(string $address): array
    {
        return collect($this->getJson("/api/$address")->assertOk()->json('data'))
            ->mapWithKeys(fn (array $group) => [$group['value'] ?? '(none)' => $group['count']])->all();
    }

    private function members(int $count): array
    {
        return Member::factory()->count($count)->create()->all();
    }

    public function test_totals_payments_on_all_pages_without_mixing_currencies(): void
    {
        [$sara, $omar] = $this->members(2);
        $dollars = Plan::factory()->create(['name' => 'Monthly', 'price' => 500]);
        $pounds = Plan::factory()->create(['name' => 'شهري', 'price' => 9000000, 'currency' => 'LBP']);
        $first = $this->subscribe($sara, '2026-01-01', '2026-12-31', $dollars);
        $second = $this->subscribe($omar, '2026-01-01', '2026-12-31', $pounds);
        for ($i = 0; $i < 12; $i++) {
            $this->pay($first, 10.05, '2026-02-01');
        }
        $this->pay($first, 1, '2026-03-05', ['method' => 'card']);
        $this->pay($second, 300000, '2026-03-06');
        $period = 'from=2026-01-01&to=2026-12-31';

        $this->getJson("/api/payments/groups?$period&group_by=method")->assertOk()->assertExactJson(['data' => [
            ['value' => 'cash', 'count' => 13, 'totals' => ['amount' => ['USD' => 120.6, 'LBP' => 300000]]],
            ['value' => 'card', 'count' => 1, 'totals' => ['amount' => ['USD' => 1, 'LBP' => 0]]],
        ]]);
        // Sorted by an amount, the groups follow their totals.
        $this->assertSame(['card' => 1, 'cash' => 13], $this->sizes("payments/groups?$period&group_by=method&sort=USD"));
        // The newest month first, unless asked otherwise.
        $this->assertSame(['2026-03' => 2, '2026-02' => 12], $this->sizes("payments/groups?$period&group_by=paid_on"));
        $this->assertSame(['2026-02' => 12, '2026-03' => 2], $this->sizes("payments/groups?$period&group_by=paid_on&sort=paid_on"));
        // A group in a group, and the records in it.
        $this->assertSame(['شهري' => 1], $this->sizes("payments/groups?$period&group_by=plan_name&within[method]=cash&within[paid_on]=2026-03"));
        $this->getJson("/api/payments?$period&within[method]=cash&within[plan_name]=Monthly")->assertJsonPath('meta.total', 12);
        // The search, filters and period count too.
        $this->assertSame(['cash' => 1], $this->sizes('payments/groups?from=2026-03-01&to=2026-03-31&group_by=method&method=cash'));
    }

    public function test_finds_the_group_without_a_value(): void
    {
        $subscription = $this->subscribe($this->members(1)[0], '2026-01-01', '2026-01-31');
        $this->pay($subscription, 1, '2026-01-01');
        $this->pay($subscription, 2, '2026-01-01')->update(['recorded_by' => null]);
        $period = 'from=2026-01-01&to=2026-01-31';

        $this->assertSame(['Test Admin' => 1, '(none)' => 1], $this->sizes("payments/groups?$period&group_by=recorded_by"));
        $this->getJson("/api/payments?$period&within[recorded_by]=")
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.amount', 2);
    }

    public function test_groups_members_as_the_list_shows_them(): void
    {
        [$active, $upcoming, $expired, , $private] = $this->members(5);
        $this->subscribe($active, $this->day('-40 days'), $this->day('-10 days'));
        $this->subscribe($active, $this->day(), $this->day());
        $this->subscribe($upcoming, $this->day('+1 day'), $this->day('+2 days'));
        $this->subscribe($expired, '2020-01-01', '2020-01-31');
        $this->subscribe($private, $this->day(), $this->day('+9 days'))->update(['class_count' => 5]);

        $shown = collect($this->getJson('/api/members')->json('data'))->countBy('membership')->sortKeys()->all();
        $this->assertSame(['active' => 1, 'expired' => 1, 'none' => 2, 'upcoming' => 1], $shown);
        $this->assertSame($shown, $this->sizes('members/groups?group_by=membership'));
        foreach ($shown as $membership => $count) {
            $data = $this->getJson("/api/members?within[membership]=$membership")->assertJsonCount($count, 'data')->json('data');
            $this->assertSame([$membership], array_values(array_unique(array_column($data, 'membership'))));
        }
        $this->getJson('/api/members?within[ends_on]=2020-01')->assertJsonPath('data.*.id', [$expired->id]);
        $this->assertSame(2, $this->sizes('members/groups?group_by=ends_on')['(none)']);
    }

    public function test_groups_members_by_all_their_plans(): void
    {
        [$both, $same, $one] = $this->members(4);
        $month = Plan::factory()->create(['name' => 'Monthly']);
        $yoga = Plan::factory()->create(['name' => 'يوغا']);
        $this->subscribe($both, $this->day(), $this->day(), $month);
        $this->subscribe($both, $this->day('+1 day'), $this->day('+1 day'), $yoga);
        $this->subscribe($same, $this->day('-1 day'), $this->day(), $yoga);
        $this->subscribe($same, $this->day(), $this->day(), $month);
        $this->subscribe($one, $this->day(), $this->day(), $month);
        $this->subscribe($one, '2020-01-01', '2020-01-31', $yoga);

        // Everyone is in one group, so the sizes add up to the number of members.
        $this->assertSame(['Monthly' => 1, 'Monthly, يوغا' => 2, '(none)' => 1], $this->sizes('members/groups?group_by=plans'));
        $this->getJson('/api/members?within[plans]='.urlencode('Monthly, يوغا'))->assertJsonPath('meta.total', 2);
        $this->getJson('/api/members?within[plans]=')->assertJsonPath('meta.total', 1);
    }

    public function test_groups_subscriptions_with_price_and_debt(): void
    {
        [$member] = $this->members(1);
        $plan = Plan::factory()->create(['name' => 'Monthly', 'price' => 30]);
        $old = $this->subscribe($member, $this->day('-40 days'), $this->day('-10 days'), $plan);
        $this->pay($old, 10.5, $this->day());
        $this->pay($old, 9.5, $this->day());
        $this->subscribe($member, $this->day('-1 day'), $this->day(), $plan);
        $this->subscribe($member, $this->day('+1 day'), $this->day('+9 days'), $plan);

        $this->assertSame(['active' => 1, 'expired' => 1, 'upcoming' => 1], $this->sizes('subscriptions/groups?group_by=status'));
        $this->getJson('/api/subscriptions/groups?group_by=plan_name&within[status]=expired')->assertExactJson(['data' => [[
            'value' => 'Monthly', 'count' => 1,
            'totals' => ['price' => ['USD' => 30, 'LBP' => 0], 'due' => ['USD' => 10, 'LBP' => 0]],
        ]]]);
        $this->getJson('/api/subscriptions?within[status]=expired')->assertJsonPath('data.*.id', [$old->id]);
        $this->assertSame(['Monthly' => 3], $this->sizes('subscriptions/groups?group_by=plan_name&payment=unpaid'));
    }

    public function test_groups_users_and_private_classes(): void
    {
        $karim = User::factory()->create(['name' => 'Karim', 'role' => User::COACH, 'must_change_password' => true]);
        $maya = User::factory()->create(['name' => 'Maya', 'role' => User::COACH, 'is_active' => false]);
        foreach ([$karim, $karim, $maya] as $coach) {
            $this->subscribe($this->members(1)[0], $this->day(), $this->day())->update(['class_count' => 5, 'coach_id' => $coach->id]);
        }

        $this->assertSame(['admin' => 1, 'coach' => 2], $this->sizes('users/groups?group_by=role'));
        $this->assertSame(['allowed' => 1, 'blocked' => 1, 'firstPassword' => 1], $this->sizes('users/groups?group_by=access'));
        $this->getJson('/api/users?within[access]=blocked')->assertJsonPath('data.*.name', ['Maya']);
        $this->assertSame(['Karim' => 2, 'Maya' => 1], $this->sizes('packages/groups?group_by=coach'));
        $this->getJson('/api/packages?within[coach]=Karim')->assertJsonPath('meta.total', 2);

        // Coaches count only their own clients.
        $this->actingAs($karim->fresh()->forceFill(['must_change_password' => false]));
        $this->assertSame(['Karim' => 2], $this->sizes('packages/groups?group_by=coach'));
    }

    public function test_refuses_unknown_groups(): void
    {
        foreach (['members', 'subscriptions', 'packages', 'users'] as $list) {
            $this->getJson("/api/$list/groups")->assertOnlyJsonValidationErrors('group_by');
            $this->getJson("/api/$list/groups?group_by=password")->assertOnlyJsonValidationErrors('group_by');
            $this->getJson("/api/$list?within[password]=x")->assertOnlyJsonValidationErrors('within');
        }
    }

    public function test_exports_every_match(): void
    {
        $karim = User::factory()->create(['name' => '=Karim', 'email' => 'karim@example.com', 'role' => User::COACH, 'must_change_password' => true]);
        $member = Member::factory()->create(['name' => 'سارة', 'phone' => '03 123 456']);
        $plan = Plan::factory()->create(['name' => 'Monthly', 'price' => 30]);
        $pounds = Plan::factory()->create(['name' => 'Yoga', 'price' => 900000, 'currency' => 'LBP']);
        $this->pay($this->subscribe($member, '2020-01-01', '2020-01-31', $plan), 10.4, '2020-01-01');
        $this->subscribe($member, '2020-02-01', '2020-02-29', $pounds)->update(['class_count' => 5, 'coach_id' => $karim->id]);
        $lines = fn (string $address) => explode("\r\n", trim($this->get("/api/$address")->assertOk()->assertDownload()->streamedContent()));

        $this->assertSame([
            "\u{FEFF}Member,Plan,\"First day\",\"Last day\",Status,\"Price (USD)\",\"Price (LBP)\",\"Owes (USD)\",\"Owes (LBP)\"",
            'سارة,Yoga,2020-02-01,2020-02-29,Expired,,900000,,900000',
            'سارة,Monthly,2020-01-01,2020-01-31,Expired,30,,19.6,',
        ], $lines('subscriptions/export?lang=en'));
        $this->assertSame(["سارة,\"03 123 456\",'=Karim,Yoga,5,5,2020-02-29"], array_slice($lines('packages/export?lang=en&per_page=1'), 1));
        $this->assertSame([
            "\u{FEFF}الاسم,\"البريد الإلكتروني\",الدور,الدخول",
            "'=Karim,karim@example.com,مدرّب,\"لم يختر كلمة مرور بعد\"",
        ], $lines('users/export?lang=ar&role=coach'));
    }
}
