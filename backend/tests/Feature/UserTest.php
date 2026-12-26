<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserTest extends TestCase
{
    use RefreshDatabase;

    private const COACH = [
        'name' => 'Karim', 'email' => 'Karim@Example.com', 'role' => 'coach', 'is_active' => true, 'password' => 'first pass',
    ];

    public function test_adds_a_coach_who_must_choose_a_password(): void
    {
        $this->signIn();
        $id = $this->postJson('/api/users', self::COACH)->assertCreated()
            ->assertJsonPath('data.email', 'karim@example.com')
            ->assertJsonPath('data.must_change_password', true)
            ->assertJsonMissingPath('data.password')->json('data.id');

        $this->actingAs(User::find($id));
        $this->getJson('/api/user')->assertOk();
        $this->getJson('/api/members')->assertForbidden()->assertJsonPath('code', 'password_change_required');
        $change = fn (string $new) => $this->putJson('/api/user/password', ['current_password' => 'first pass', 'new_password' => $new]);
        $change('first pass')->assertOnlyJsonValidationErrors('new_password');
        $change('my own pass')->assertOk()->assertJsonPath('data.must_change_password', false);
        $this->getJson('/api/members')->assertOk();
    }

    public function test_a_client_belongs_to_one_member_and_follows_their_name(): void
    {
        $this->signIn();
        $member = Member::factory()->create(['name' => 'Sara']);
        $input = ['email' => 'sara@example.com', 'role' => 'client', 'is_active' => true, 'password' => 'first pass'];

        $this->postJson('/api/users', $input)->assertOnlyJsonValidationErrors('member_id');
        $this->postJson('/api/users', $input + ['member_id' => 999])->assertOnlyJsonValidationErrors('member_id');
        $input['member_id'] = $member->id;
        $id = $this->postJson('/api/users', $input)->assertCreated()->assertJsonPath('data.name', 'Sara')->json('data.id');
        $this->postJson('/api/users', ['email' => 'other@example.com'] + $input)->assertOnlyJsonValidationErrors('member_id');

        $this->getJson("/api/members/$member->id")->assertJsonPath('data.user_id', $id);
        $this->getJson('/api/members?without_login=1')->assertJsonPath('meta.total', 0);
        $this->putJson("/api/members/$member->id", ['name' => 'Sara H.', 'phone' => '1'])->assertOk();
        $this->getJson("/api/users/$id")->assertJsonPath('data.name', 'Sara H.');

        // A client never becomes staff, or another member.
        $this->putJson("/api/users/$id", ['role' => 'admin'] + $input)->assertOnlyJsonValidationErrors('role');
        $other = Member::factory()->create();
        $this->putJson("/api/users/$id", ['member_id' => $other->id] + $input)->assertOk()->assertJsonPath('data.member_id', $member->id);

        $this->deleteJson("/api/members/$member->id")->assertNoContent();
        $this->assertDatabaseMissing('users', ['id' => $id]);
    }

    public function test_changes_staff_and_ends_their_sessions(): void
    {
        $this->signIn();
        $coach = User::factory()->create(['role' => 'coach']);
        $input = ['name' => 'New name', 'email' => $coach->email, 'role' => 'admin', 'is_active' => true];
        $this->putJson("/api/users/$coach->id", $input)->assertOk()->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.must_change_password', false);
        $this->putJson("/api/users/$coach->id", ['role' => 'client'] + $input)->assertOnlyJsonValidationErrors('role');
        $this->putJson("/api/users/$coach->id", ['password' => 'given pass'] + $input)->assertJsonPath('data.must_change_password', true);

        $this->putJson("/api/users/$coach->id", ['is_active' => false] + $input)->assertOk();
        $this->actingAs($coach->refresh());
        $this->getJson('/api/user')->assertUnauthorized();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['email' => $coach->email, 'password' => 'given pass'])
            ->assertUnauthorized()->assertJsonPath('code', 'invalid_credentials');
    }

    public function test_an_admin_cannot_lock_themselves_out(): void
    {
        $admin = $this->signIn();
        $input = ['name' => 'Me', 'email' => $admin->email, 'role' => 'admin', 'is_active' => true];
        $this->putJson("/api/users/$admin->id", $input)->assertOk();
        $this->putJson("/api/users/$admin->id", ['role' => 'coach', 'is_active' => false] + $input)
            ->assertOnlyJsonValidationErrors(['role', 'is_active']);
        $this->putJson("/api/users/$admin->id", ['password' => 'other pass'] + $input)->assertOk();
        $this->assertFalse($admin->refresh()->must_change_password);
        $this->deleteJson("/api/users/$admin->id")->assertConflict()->assertJsonPath('code', 'own_account');
    }

    public function test_who_recorded_a_payment_is_kept(): void
    {
        $recorder = $this->signIn();
        $payment = $this->pay($this->subscribe(Member::factory()->create(), '2026-01-01', '2026-01-31'), 5, '2026-01-01');
        $this->assertSame($recorder->id, $payment->recorded_by);
        $this->signIn();
        $this->deleteJson("/api/users/$recorder->id")->assertConflict()->assertJsonPath('code', 'in_use');
        $unused = User::factory()->create();
        $this->deleteJson("/api/users/$unused->id")->assertNoContent();
    }

    public function test_searches_filters_and_pages(): void
    {
        $this->signIn();
        User::factory()->create(['name' => 'أحمد', 'role' => 'coach']);
        User::factory()->count(11)->create(['role' => 'coach']);
        $this->getJson('/api/users?role=coach&page=2')->assertJsonPath('meta.total', 12)->assertJsonCount(2, 'data');
        $this->getJson('/api/users?search='.urlencode('احمد'))->assertJsonPath('data.*.name', ['أحمد']);
        $this->getJson('/api/users?role=boss&sort=password')->assertOnlyJsonValidationErrors(['role', 'sort']);
    }

    public function test_a_coach_sees_members_without_money_or_notes(): void
    {
        $this->signIn();
        $member = Member::factory()->create(['name' => 'Sara', 'notes' => 'private', 'birth_date' => '1990-01-01']);
        $this->pay($this->subscribe($member, $this->day('-1 day'), $this->day()), 5, $this->day());
        $user = $this->signIn(User::COACH);

        $this->getJson('/api/members')->assertOk()->assertJsonPath('data.0.membership', 'active');
        $this->getJson("/api/members/$member->id")->assertOk()->assertExactJson(['data' => [
            'id' => $member->id, 'name' => 'Sara', 'phone' => $member->phone, 'email' => null,
            'subscriptions' => [[
                'id' => $member->subscriptions[0]->id, 'plan_name' => 'Monthly', 'status' => 'active',
                'starts_on' => $this->day('-1 day'), 'ends_on' => $this->day(),
                'class_count' => null, 'classes_done' => 0, 'coach' => null,
            ]],
        ]]);

        $this->assertRefused($member, $user);
        $this->getJson('/api/membership')->assertForbidden();
    }

    public function test_a_client_sees_only_their_own_membership(): void
    {
        $this->signIn();
        [$mine, $other] = [Member::factory()->create(['name' => 'Sara', 'notes' => 'private']), Member::factory()->create()];
        $this->pay($this->subscribe($mine, $this->day('-1 day'), $this->day()), 12.5, $this->day());
        $this->pay($this->subscribe($other, $this->day(), $this->day()), 7, $this->day());
        $user = $this->signIn(User::CLIENT, ['member_id' => $mine->id]);

        $answer = $this->getJson('/api/membership')->assertOk()
            ->assertJsonPath('data.name', 'Sara')
            ->assertJsonCount(1, 'data.subscriptions')->assertJsonPath('data.subscriptions.0.paid', 12.5)
            ->assertJsonCount(1, 'data.payments')->assertJsonPath('data.payments.0.paid_amount', 12.5)
            ->assertJsonMissingPath('data.payments.0.recorded_by');
        $this->assertStringNotContainsString('private', $answer->content());

        $this->getJson('/api/members')->assertForbidden();
        $this->getJson("/api/members/$mine->id")->assertForbidden();
        $this->assertRefused($mine, $user);
        $this->signIn(User::CLIENT);
        $this->getJson('/api/membership')->assertForbidden();
    }

    /** Everything that is for admins only. */
    private function assertRefused(Member $member, User $user): void
    {
        $subscription = $member->subscriptions()->first();
        $payment = $subscription->payments()->first();
        foreach ([
            ['GET', '/api/members/export'], ['POST', '/api/members', ['name' => 'A', 'phone' => '1']],
            ['PUT', "/api/members/$member->id", ['name' => 'A', 'phone' => '1']], ['DELETE', "/api/members/$member->id"],
            ['POST', "/api/members/$member->id/subscriptions", ['plan_id' => 1, 'starts_on' => '2026-01-01']],
            ['GET', '/api/subscriptions'], ['GET', '/api/subscriptions/groups?group_by=status'],
            ['GET', '/api/users/groups?group_by=role'], ['GET', '/api/users/export'],
            ['GET', '/api/subscriptions/export'], ['GET', '/api/packages/export'],
            ['GET', '/api/payments/groups?group_by=method&from=2026-01-01&to=2026-01-31'], ['GET', "/api/subscriptions/$subscription->id"],
            ['PUT', "/api/subscriptions/$subscription->id"], ['DELETE', "/api/subscriptions/$subscription->id"],
            ['POST', "/api/subscriptions/$subscription->id/payments", ['amount' => 1, 'currency' => 'USD', 'method' => 'cash', 'paid_on' => '2026-01-01']],
            ['GET', '/api/payments?from=2026-01-01&to=2026-01-31'], ['GET', '/api/payments/export?from=2026-01-01&to=2026-01-31'],
            ['DELETE', "/api/payments/$payment->id"], ['GET', '/api/plans'], ['DELETE', "/api/plans/$subscription->plan_id"],
            ['GET', '/api/coaches'], ['GET', '/api/follow-up'], ['GET', '/api/dashboard'], ['GET', '/api/reports/daily?date=2026-01-01'],
            // An empty body is refused before it is checked, so nobody can find out which emails exist.
            ['GET', '/api/users'], ['POST', '/api/users', []], ['GET', "/api/users/$user->id"],
            ['PUT', "/api/users/$user->id", ['role' => 'admin']], ['DELETE', "/api/users/$user->id"],
        ] as $call) {
            [$method, $path] = $call;
            $this->json($method, $path, $call[2] ?? [])->assertForbidden();
        }
    }
}
