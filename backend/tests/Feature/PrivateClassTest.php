<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrivateClassTest extends TestCase
{
    use RefreshDatabase;

    private function coach(array $values = []): User
    {
        return User::factory()->create($values + ['role' => User::COACH]);
    }

    private function package(User $coach, array $values = [], ?Member $member = null): Subscription
    {
        $member ??= Member::factory()->create(['name' => 'Sara']);
        $package = $this->subscribe($member, $this->day('-10 days'), $this->day('+10 days'));
        $package->update($values + ['class_count' => 2, 'coach_id' => $coach->id]);

        return $package;
    }

    public function test_sells_a_package_with_a_coach(): void
    {
        $this->signIn();
        [$coach, $member] = [$this->coach(['name' => 'Karim']), Member::factory()->create()];
        $plan = $this->postJson('/api/plans', [
            'name' => 'Private', 'price' => 200, 'currency' => 'USD', 'duration_count' => 3, 'duration_unit' => 'month',
            'class_count' => 10, 'is_active' => true,
        ])->assertCreated()->assertJsonPath('data.class_count', 10)->json('data.id');
        $sell = fn (array $values) => $this->postJson("/api/members/$member->id/subscriptions", $values + [
            'plan_id' => $plan, 'starts_on' => $this->day(),
        ]);

        $sell([])->assertOnlyJsonValidationErrors('coach_id');
        $sell(['coach_id' => auth()->id()])->assertOnlyJsonValidationErrors('coach_id');
        $sell(['coach_id' => $this->coach(['is_active' => false])->id])->assertOnlyJsonValidationErrors('coach_id');
        $sell(['coach_id' => $coach->id])->assertCreated()->assertJsonFragment([
            'coach' => 'Karim', 'class_count' => 10, 'classes_done' => 0, 'price' => 200,
        ]);
        // A normal membership has no coach, whatever is sent.
        $sell(['coach_id' => $coach->id, 'plan_id' => Plan::factory()->create()->id])->assertJsonPath('data.coach', null);
        $this->getJson('/api/coaches')->assertExactJson(['data' => [['id' => $coach->id, 'name' => 'Karim']]]);
        $this->getJson('/api/follow-up?days=7')->assertJsonFragment(['id' => $member->id]);
    }

    public function test_a_package_is_no_membership(): void
    {
        $this->signIn();
        $package = $this->package($this->coach(), ['ends_on' => $this->day('+3 days')]);
        $this->getJson('/api/members')->assertJsonPath('data.0.membership', 'none')->assertJsonPath('data.0.ends_on', null);
        $this->getJson('/api/members?membership=active')->assertJsonPath('meta.total', 0);
        $this->getJson('/api/dashboard')->assertJsonPath('data.members.active', 0)->assertJsonPath('data.ending_soon', 0);

        $this->subscribe($package->member, $this->day('-40 days'), $this->day('-5 days'));
        $this->getJson('/api/members')->assertJsonPath('data.0.membership', 'expired')
            ->assertJsonPath('data.0.ends_on', $this->day('-5 days'));
    }

    public function test_a_coach_records_classes_of_their_own_clients_until_none_are_left(): void
    {
        $coach = $this->signIn(User::COACH);
        $package = $this->package($coach);
        $record = fn (string $day) => $this->postJson("/api/packages/$package->id/classes", ['held_on' => $day]);

        $record($this->day('+1 day'))->assertOnlyJsonValidationErrors('held_on');
        $record($this->day('-11 days'))->assertOnlyJsonValidationErrors('held_on');
        $record('yesterday')->assertOnlyJsonValidationErrors('held_on');
        $record($this->day('-10 days'))->assertOk()->assertJsonPath('data.classes_done', 1);
        $answer = $record($this->day())->assertOk()
            ->assertJsonPath('data.classes.*.held_on', [$this->day(), $this->day('-10 days')])
            ->assertJsonPath('data.classes.0.recorded_by', 'Test Coach');
        $this->assertStringNotContainsString('price', $answer->content());
        $record($this->day())->assertUnprocessable()->assertJsonPath('code', 'no_classes_left');

        // Only admins take a class back or change the coach.
        $class = $answer->json('data.classes.0.id');
        $this->deleteJson("/api/private-classes/$class")->assertForbidden();
        $this->putJson("/api/packages/$package->id/coach", ['coach_id' => $coach->id])->assertForbidden();
        $this->signIn();
        $this->deleteJson("/api/subscriptions/$package->id")->assertConflict()->assertJsonPath('code', 'in_use');
        $this->deleteJson("/api/private-classes/$class")->assertNoContent();
        $record($this->day())->assertOk()->assertJsonPath('data.classes_done', 2);
    }

    public function test_nobody_else_opens_a_package(): void
    {
        $package = $this->package($this->coach());
        $client = ['member_id' => $package->member_id];
        foreach ([[User::COACH, []], [User::CLIENT, $client]] as [$role, $values]) {
            $this->signIn($role, $values);
            $this->getJson("/api/packages/$package->id")->assertForbidden();
            $this->postJson("/api/packages/$package->id/classes", ['held_on' => $this->day()])->assertForbidden();
            $this->postJson("/api/packages/$package->id/classes")->assertForbidden();
        }
        $this->getJson('/api/packages')->assertForbidden();
        // A membership is not a package.
        $this->signIn();
        $membership = $this->subscribe($package->member, $this->day(), $this->day());
        $this->getJson("/api/packages/$membership->id")->assertNotFound();
    }

    public function test_lists_own_clients_for_a_coach_and_all_for_an_admin(): void
    {
        [$karim, $maya] = [$this->coach(['name' => 'Karim']), $this->coach(['name' => 'Maya'])];
        $this->package($karim, ['ends_on' => $this->day('-1 day')], Member::factory()->create(['name' => 'Old']));
        $done = $this->package($karim, ['class_count' => 1], Member::factory()->create(['name' => 'Done']));
        $done->classes()->create(['held_on' => $this->day(), 'recorded_by' => $karim->id]);
        $this->package($karim, [], Member::factory()->create(['name' => 'Open']));
        $this->package($maya, [], Member::factory()->create(['name' => 'Hers']));

        $names = fn (string $query) => collect($this->getJson("/api/packages$query")->assertOk()->json('data'))
            ->pluck('member_name')->sort()->values()->all();
        $this->actingAs($karim);
        $this->assertSame(['Done', 'Old', 'Open'], $names(''));
        $this->assertSame(['Open'], $names('?state=open'));
        $this->assertSame(['Done', 'Old'], $names('?state=finished'));
        $this->assertSame(['Done', 'Old', 'Open'], $names("?coach_id=$maya->id"));

        $this->signIn();
        $this->assertCount(4, $names(''));
        $this->assertSame(['Hers'], $names("?coach_id=$maya->id"));
        $this->assertSame(['Open'], $names('?search=ope'));
        $this->getJson('/api/packages?sort=-member_name')->assertJsonPath('data.0.member_name', 'Open')
            ->assertJsonPath('filters.coaches.*.name', ['Karim', 'Maya']);
    }

    public function test_a_package_moves_to_another_coach(): void
    {
        [$old, $new] = [$this->coach(), $this->coach(['name' => 'Maya'])];
        $package = $this->package($old);
        $this->signIn();
        $this->deleteJson("/api/users/$old->id")->assertConflict()->assertJsonPath('code', 'in_use');
        $this->putJson("/api/packages/$package->id/coach", ['coach_id' => 0])->assertOnlyJsonValidationErrors('coach_id');
        $this->putJson("/api/packages/$package->id/coach", ['coach_id' => $new->id])->assertOk()->assertJsonPath('data.coach', 'Maya');
        $this->actingAs($old);
        $this->getJson("/api/packages/$package->id")->assertForbidden();
        $this->actingAs($new);
        $this->getJson("/api/packages/$package->id")->assertOk();
    }

    public function test_a_client_sees_their_classes(): void
    {
        $coach = $this->coach(['name' => 'Karim']);
        $package = $this->package($coach);
        $package->classes()->create(['held_on' => $this->day('-2 days'), 'recorded_by' => $coach->id]);
        $this->signIn(User::CLIENT, ['member_id' => $package->member_id]);
        $this->getJson('/api/membership')->assertOk()
            ->assertJsonPath('data.subscriptions.0.coach', 'Karim')
            ->assertJsonPath('data.subscriptions.0.classes_done', 1)
            ->assertJsonPath('data.subscriptions.0.class_days', [$this->day('-2 days')]);
    }
}
