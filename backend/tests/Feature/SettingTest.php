<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class SettingTest extends TestCase
{
    use RefreshDatabase;

    /** One transparent pixel. */
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    private function file(string $name, ?string $content = null): UploadedFile
    {
        // Not a fake one: those take their type from the name instead of the content.
        $path = tempnam(sys_get_temp_dir(), 'logo');
        file_put_contents($path, $content ?? base64_decode(self::PNG));
        $this->beforeApplicationDestroyed(fn () => @unlink($path));

        return new UploadedFile($path, $name, test: true);
    }

    public function test_everyone_sees_the_name_before_and_after_an_admin_changes_it(): void
    {
        $this->getJson('/api/settings')->assertOk()->assertExactJson(['data' => ['name' => config('app.name'), 'logo_url' => null]]);
        $this->getJson('/api/settings/logo')->assertNotFound();

        $this->signIn();
        $this->postJson('/api/settings', ['name' => ' نادي الأبطال '])->assertOk()->assertJsonPath('data.name', 'نادي الأبطال');
        $this->postJson('/api/settings', ['name' => 'Iron House'])->assertOk();
        $this->assertDatabaseCount('settings', 1);

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/settings')->assertJsonPath('data.name', 'Iron House');
    }

    public function test_shows_replaces_and_removes_the_logo(): void
    {
        $this->signIn();
        $save = fn (array $input) => $this->post('/api/settings', $input + ['name' => 'Iron House'], ['Accept' => 'application/json'])->assertOk();

        $url = $save(['logo' => $this->file('logo.png')])->json('data.logo_url');
        $answer = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertSame(base64_decode(self::PNG), $answer->getContent());
        $this->assertStringContainsString('immutable', $answer->headers->get('Cache-Control'));

        // Another name keeps the logo. Another logo gets another address.
        $save(['name' => 'Iron'])->assertJsonPath('data.logo_url', $url);
        $this->assertNotSame($url, $save(['logo' => $this->file('b.png', base64_decode(self::PNG).'x')])->json('data.logo_url'));

        $save(['remove_logo' => '1'])->assertJsonPath('data.logo_url', null);
        $this->get($url)->assertNotFound();
    }

    public function test_refuses_other_files_and_missing_or_long_names(): void
    {
        $this->signIn();
        $svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
        foreach ([
            $this->file('logo.svg', $svg),
            $this->file('logo.png', $svg),
            $this->file('logo.png', '<?php echo 1;'),
            $this->file('logo.png', base64_decode(self::PNG).str_repeat(' ', 1024 * 1024)),
            'text',
        ] as $logo) {
            $this->post('/api/settings', ['name' => 'Iron', 'logo' => $logo], ['Accept' => 'application/json'])
                ->assertOnlyJsonValidationErrors('logo');
        }
        $this->postJson('/api/settings', ['name' => ' '])->assertOnlyJsonValidationErrors('name');
        $this->postJson('/api/settings', ['name' => str_repeat('a', 41)])->assertOnlyJsonValidationErrors('name');

        $this->withHeader('Accept-Language', 'ar')
            ->post('/api/settings', ['name' => 'Iron', 'logo' => $this->file('logo.png', $svg)], ['Accept' => 'application/json'])
            ->assertJsonPath('errors.logo.0', 'يجب أن يكون الشعار صورة من نوع: png, jpg, webp.');
        $this->assertDatabaseCount('settings', 0);
    }

    public function test_only_admins_change_them(): void
    {
        $this->postJson('/api/settings', ['name' => 'Mine'])->assertUnauthorized();
        foreach ([User::COACH, User::CLIENT] as $role) {
            $this->signIn($role);
            $this->postJson('/api/settings', [])->assertForbidden();
        }
    }
}
