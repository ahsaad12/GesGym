<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MemberTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
    }

    /** @return list<string> */
    private function names(string $query = ''): array
    {
        return $this->getJson("/api/members?$query")->assertOk()->json('data.*.name');
    }

    public function test_creates_shows_and_updates_a_member(): void
    {
        $input = ['name' => ' سارة Haddad ', 'phone' => '0911', 'email' => 'Sara@Example.com', 'birth_date' => '2000-02-29', 'notes' => ''];
        $id = $this->postJson('/api/members', $input)->assertCreated()->json('data.id');
        $this->getJson("/api/members/$id")->assertOk()->assertExactJson([
            'data' => [
                'id' => $id, 'name' => 'سارة Haddad', 'phone' => '0911', 'email' => 'sara@example.com',
                'birth_date' => '2000-02-29', 'notes' => null, 'user_id' => null, 'subscriptions' => [],
            ],
            'payments' => [],
            'last_exchange_rate' => null,
        ]);

        $this->putJson("/api/members/$id", ['phone' => '0999'] + $input)->assertOk()->assertJsonPath('data.phone', '0999');
        $this->putJson('/api/members/999', $input)->assertNotFound();
        $this->getJson('/api/members/999')->assertNotFound();
    }

    public function test_explains_errors_per_field(): void
    {
        $this->postJson('/api/members', ['name' => ' ', 'email' => 'bad', 'birth_date' => '2001-02-30'])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors(['name', 'phone', 'email', 'birth_date']);
    }

    public function test_searches_without_accents_and_hamza(): void
    {
        foreach (['أحمد' => '03 000 001', 'José' => '03 000 002', 'Omar 100%' => '03 000 003'] as $name => $phone) {
            Member::factory()->create(['name' => $name, 'phone' => $phone, 'email' => "$phone@example.com"]);
        }
        $this->assertSame(['أحمد'], $this->names('search='.urlencode('احمد')));
        $this->assertSame(['أحمد'], $this->names('search='.urlencode('أَحْمَد')));
        Member::factory()->create(['name' => 'مُؤمن آل علي']);
        $this->assertSame(['مُؤمن آل علي'], $this->names('search='.urlencode('مومن ال')));
        $this->assertSame(['José'], $this->names('search=JOSE'));
        $this->assertSame(['José'], $this->names('search=000 002'));
        $this->assertSame(['Omar 100%'], $this->names('search=%25'));
        $this->assertSame([], $this->names('search=_'));
    }

    public function test_filters_and_sorts_by_membership(): void
    {
        $active = Member::factory()->create(['name' => 'Active', 'email' => 'z@example.com']);
        $this->subscribe($active, $this->day('-1 day'), $this->day());
        $this->subscribe($active, $this->day('-90 days'), $this->day('-60 days'));
        $this->subscribe(Member::factory()->create(['name' => 'Upcoming']), $this->day('+1 day'), $this->day('+30 days'));
        $this->subscribe(Member::factory()->create(['name' => 'Expired']), $this->day('-9 days'), $this->day('-1 day'));
        Member::factory()->create(['name' => 'New']);

        $this->assertSame(['Active', 'Expired', 'New', 'Upcoming'], $this->names());
        $this->assertSame(['active', 'expired', 'none', 'upcoming'], $this->getJson('/api/members')->json('data.*.membership'));
        foreach (['active' => 'Active', 'upcoming' => 'Upcoming', 'expired' => 'Expired', 'none' => 'New'] as $filter => $name) {
            $this->assertSame([$name], $this->names("membership=$filter"));
        }

        $this->assertSame(['Expired', 'Active', 'Upcoming', 'New'], $this->names('sort=ends_on'));
        $this->assertSame(['Upcoming', 'Active', 'Expired', 'New'], $this->names('sort=-ends_on'));
        $this->assertSame('Active', $this->names('sort=-email')[0]);
        $this->getJson('/api/members?sort=notes')->assertUnprocessable();
        $this->getJson('/api/members?membership=x&per_page=101')->assertOnlyJsonValidationErrors(['membership', 'per_page']);
    }

    public function test_sends_one_page_at_a_time(): void
    {
        foreach (range(11, 33) as $i) {
            Member::factory()->create(['name' => "Member $i"]);
        }
        $this->getJson('/api/members?page=3&per_page=10')->assertOk()
            ->assertJsonPath('meta.total', 23)
            ->assertJsonPath('data.*.name', ['Member 31', 'Member 32', 'Member 33']);
    }

    public function test_exports_every_match_as_safe_text(): void
    {
        foreach (range(1, 12) as $i) {
            Member::factory()->create(['name' => 'أحمد', 'phone' => '+961 3 000 000']);
        }
        Member::factory()->create(['name' => 'Omar']);
        Member::factory()->create(['name' => '=SUM(1), "x"', 'phone' => '1', 'email' => 'x@example.com']);

        $response = $this->get('/api/members/export?per_page=5&lang=ar&search='.urlencode('احمد'))->assertOk()->assertDownload('members.csv');
        $lines = explode("\r\n", trim($response->streamedContent()));
        $this->assertSame("\u{FEFF}الاسم,الهاتف,\"البريد الإلكتروني\",العضوية,الباقة,\"آخر يوم\"", $lines[0]);
        $this->assertCount(13, $lines);
        $this->assertSame("أحمد,\"'+961 3 000 000\",,\"لا يوجد\",,", $lines[1]);
        $this->assertStringContainsString(
            "\"'=SUM(1), \"\"x\"\"\",1,x@example.com,None,,",
            $this->get('/api/members/export?lang=en')->streamedContent(),
        );
    }

    public function test_shows_and_filters_by_plans_that_have_not_ended(): void
    {
        $month = Plan::factory()->create(['name' => 'Monthly']);
        $week = Plan::factory()->create(['name' => 'أسبوعي']);
        $unused = Plan::factory()->create(['name' => 'Unused']);
        [$both, $old] = [Member::factory()->create(['name' => 'Both']), Member::factory()->create(['name' => 'Old'])];
        $this->subscribe($both, $this->day('+1 day'), $this->day('+30 days'), $month);
        $this->subscribe($both, $this->day('-6 days'), $this->day(), $week);
        $this->subscribe($both, $this->day('+31 days'), $this->day('+60 days'), $month);
        $this->subscribe($old, $this->day('-30 days'), $this->day('-1 day'), $month);

        $this->getJson('/api/members')->assertOk()
            ->assertJsonPath('data.0.plans', ['أسبوعي', 'Monthly'])
            ->assertJsonPath('data.1.plans', [])
            ->assertJsonPath('filters.plans.*.id', [$month->id, $week->id]);
        $this->getJson("/api/members?plan_id=$month->id")->assertJsonPath('data.*.name', ['Both'])
            ->assertJsonPath('filters.plans.*.id', [$month->id, $week->id]);
        $this->getJson("/api/members?plan_id=$unused->id")->assertJsonPath('meta.total', 0);
        $this->getJson('/api/members?plan_id=x')->assertOnlyJsonValidationErrors('plan_id');
        $csv = $this->get("/api/members/export?lang=en&plan_id=$week->id")->streamedContent();
        $this->assertStringContainsString('"أسبوعي, Monthly"', $csv);
        $this->assertStringNotContainsString('Old', $csv);
    }

    public function test_history_is_never_deleted(): void
    {
        $member = Member::factory()->create();
        $subscription = $this->subscribe($member, '2026-01-01', '2026-01-31');
        $this->deleteJson("/api/members/$member->id")->assertConflict()->assertJsonPath('code', 'in_use');
        $subscription->delete();
        $this->deleteJson("/api/members/$member->id")->assertNoContent();
        $this->assertModelMissing($member);
    }

    public function test_lists_the_subscriptions_to_edit(): void
    {
        [$running, $ended] = Member::factory()->count(2)->sequence(['name' => 'A'], ['name' => 'B'])->create();
        Member::factory()->create(['name' => 'C']);
        $this->subscribe($running, $this->day('-60 days'), $this->day('-31 days'));
        $now = $this->subscribe($running, $this->day('-1 day'), $this->day());
        $next = $this->subscribe($running, $this->day('+1 day'), $this->day('+9 days'));
        $last = $this->subscribe($ended, $this->day('-30 days'), $this->day('-1 day'));
        $this->subscribe($ended, $this->day('-90 days'), $this->day('-60 days'));

        $this->getJson('/api/members')->assertOk()
            ->assertJsonPath('data.*.subscription_ids', [[$now->id, $next->id], [$last->id], []]);
    }
}
