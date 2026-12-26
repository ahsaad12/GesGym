<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    private function login(string $email, string $password): TestResponse
    {
        return $this->postJson('/api/login', ['email' => $email, 'password' => $password]);
    }

    #[TestWith(['GET', '/api/user'])]
    #[TestWith(['PUT', '/api/user/password'])]
    #[TestWith(['GET', '/api/members'])]
    #[TestWith(['GET', '/api/members/export'])]
    #[TestWith(['GET', '/api/plans'])]
    #[TestWith(['GET', '/api/payments'])]
    #[TestWith(['GET', '/api/payments/export'])]
    #[TestWith(['DELETE', '/api/payments/1'])]
    #[TestWith(['GET', '/api/follow-up'])]
    #[TestWith(['GET', '/api/dashboard'])]
    #[TestWith(['GET', '/api/reports/daily'])]
    #[TestWith(['GET', '/api/users'])]
    #[TestWith(['GET', '/api/membership'])]
    public function test_everything_needs_a_login(string $method, string $path): void
    {
        $this->call($method, $path, server: ['HTTP_ORIGIN' => 'http://localhost'])->assertUnauthorized();
    }

    public function test_signs_in_and_out(): void
    {
        $user = User::factory()->create(['email' => 'Admin@Example.com']);

        $this->login('ADMIN@example.com', 'correct horse')
            ->assertOk()
            ->assertExactJson(['data' => [
                'id' => $user->id, 'name' => $user->name, 'email' => 'admin@example.com', 'role' => 'admin',
                'member_id' => null, 'is_active' => true, 'must_change_password' => false,
            ]])
            ->assertCookie('gesgym_session');
        $this->assertAuthenticatedAs($user, 'web');
        $this->getJson('/api/user')->assertOk();

        $this->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_an_unknown_email_looks_like_a_wrong_password(): void
    {
        User::factory()->create(['email' => 'admin@example.com']);
        $wrong = $this->login('admin@example.com', 'nope')->assertUnauthorized()->json();
        $unknown = $this->login('nobody@example.com', 'nope')->assertUnauthorized()->json();
        $this->assertSame($wrong, $unknown);
        $this->assertSame('invalid_credentials', $wrong['code']);
    }

    public function test_checks_the_input_per_field(): void
    {
        $this->login('bad', '')->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);
        $this->withHeader('Accept-Language', 'ar')->login('bad', '')
            ->assertJsonPath('errors.password.0', 'حقل كلمة المرور مطلوب.');
    }

    public function test_locks_an_account_after_five_failures(): void
    {
        User::factory()->create(['email' => 'admin@example.com']);
        for ($i = 0; $i < 5; $i++) {
            $this->login('admin@example.com', 'nope')->assertUnauthorized();
        }
        $this->login('ádmin@example.com', 'correct horse')
            ->assertTooManyRequests()
            ->assertJson(['code' => 'too_many_attempts', 'params' => ['minutes' => 15]]);
        $this->login('other@example.com', 'nope')->assertUnauthorized();

        $this->travel(16)->minutes();
        $this->login('admin@example.com', 'correct horse')->assertOk();
    }

    public function test_changes_the_password(): void
    {
        $user = User::factory()->create();
        $this->login($user->email, 'correct horse')->assertOk();
        $change = fn (string $current, string $new) => $this->putJson('/api/user/password', [
            'current_password' => $current, 'new_password' => $new,
        ]);

        $change('wrong', 'new secret')->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $change('correct horse', 'short')->assertJsonValidationErrors('new_password');
        $change('correct horse', str_repeat('س', 37))->assertJsonValidationErrors('new_password');
        $change('correct horse', ' new secret ')->assertOk();
        $this->getJson('/api/user')->assertOk();
        $this->assertTrue(Hash::check(' new secret ', $user->refresh()->password));
    }

    public function test_guessing_the_current_password_is_limited_too(): void
    {
        $this->signIn();
        $change = fn () => $this->putJson('/api/user/password', ['current_password' => 'nope', 'new_password' => 'new secret']);
        for ($i = 0; $i < 5; $i++) {
            $change()->assertUnprocessable();
        }
        $change()->assertTooManyRequests();
    }

    public function test_other_roles_are_refused(): void
    {
        $user = User::factory()->create();
        $user->role = 'employee';
        $user->save();
        $this->actingAs($user);

        foreach (['/api/members', '/api/plans', '/api/payments?from=2026-01-01&to=2026-01-31', '/api/dashboard', '/api/follow-up'] as $path) {
            $this->getJson($path)->assertForbidden();
        }
        $this->postJson('/api/members', ['name' => 'A', 'phone' => '1'])->assertForbidden();
    }

    public function test_creates_an_admin_from_the_command_line(): void
    {
        $command = fn (string $password) => $this
            ->artisan('gym:create-user', ['name' => 'Sara', 'email' => 'Sara@Example.com'])
            ->expectsQuestion('Password (at least 8 characters)', $password);
        $command('short')->assertFailed();
        $command('correct horse')->assertSuccessful();
        $command('correct horse')->assertFailed();
        $this->login('sara@example.com', 'correct horse')->assertOk();
    }
}
