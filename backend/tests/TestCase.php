<?php

namespace Tests;

use App\Models\Member;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Services\PaymentService;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Sanctum only uses the session cookie for requests from the app's own address.
        $this->withHeader('Origin', 'http://localhost');
    }

    protected function signIn(string $role = User::ADMIN, array $values = []): User
    {
        $user = User::factory()->create($values + ['name' => 'Test '.ucfirst($role), 'role' => $role]);
        $this->actingAs($user);

        return $user;
    }

    /** A subscription from $startsOn to $endsOn, with its own plan unless one is given. */
    protected function subscribe(Member $member, string $startsOn, string $endsOn, ?Plan $plan = null): Subscription
    {
        $plan ??= Plan::factory()->create();

        return $member->subscriptions()->create([
            'plan_id' => $plan->id,
            'price' => $plan->price,
            'currency' => $plan->currency,
            'starts_on' => $startsOn,
            'ends_on' => $endsOn,
        ]);
    }

    protected function pay(Subscription $subscription, float $amount, string $day, array $input = []): Payment
    {
        return app(PaymentService::class)->record($subscription, $input + [
            'amount' => $amount,
            'currency' => $subscription->currency,
            'method' => 'cash',
            'paid_on' => $day,
        ], User::first() ?? User::factory()->create());
    }

    /** A day relative to today, such as "-3 days". */
    protected function day(string $change = 'today'): string
    {
        return today()->modify($change)->toDateString();
    }
}
