<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class PlanTest extends TestCase
{
    use RefreshDatabase;

    private const PLAN = [
        'name' => 'Monthly', 'price' => 30.10, 'currency' => 'USD',
        'duration_count' => 1, 'duration_unit' => 'month', 'class_count' => null, 'is_active' => true,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn();
    }

    public function test_creates_lists_updates_and_deletes(): void
    {
        $id = $this->postJson('/api/plans', self::PLAN)->assertCreated()
            ->assertExactJson(['data' => ['id' => Plan::first()->id] + self::PLAN])->json('data.id');
        $this->postJson('/api/plans', ['name' => 'Day pass', 'price' => 0] + self::PLAN)->assertCreated();
        $this->assertSame(['Day pass', 'Monthly'], $this->getJson('/api/plans')->json('data.*.name'));

        $this->putJson("/api/plans/$id", ['is_active' => false, 'currency' => 'LBP', 'price' => 2_000_000] + self::PLAN)->assertOk();
        $this->getJson('/api/plans')->assertJsonPath('data.1.price', 2_000_000)->assertJsonPath('data.1.is_active', false);
        $this->deleteJson("/api/plans/$id")->assertNoContent();
        $this->putJson("/api/plans/$id", self::PLAN)->assertNotFound();
    }

    #[TestWith(['name', ''])]
    #[TestWith(['price', -1])]
    #[TestWith(['price', 1.005])]
    #[TestWith(['price', '30'])]
    #[TestWith(['price', 10_000_000_001])]
    #[TestWith(['currency', 'EUR'])]
    #[TestWith(['duration_count', 0])]
    #[TestWith(['duration_unit', 'year'])]
    #[TestWith(['is_active', 1])]
    public function test_refuses_bad_values(string $field, mixed $bad): void
    {
        $this->postJson('/api/plans', [$field => $bad] + self::PLAN)->assertOnlyJsonValidationErrors($field);
    }

    public function test_pounds_are_whole(): void
    {
        $this->postJson('/api/plans', ['currency' => 'LBP', 'price' => 1000.5] + self::PLAN)->assertOnlyJsonValidationErrors('price');
    }

    public function test_a_used_plan_cannot_be_deleted(): void
    {
        $plan = Plan::factory()->create();
        $this->subscribe(Member::factory()->create(), '2026-01-01', '2026-01-31', $plan);
        $this->deleteJson("/api/plans/$plan->id")->assertConflict()->assertJsonPath('code', 'in_use');
    }
}
