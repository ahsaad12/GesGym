<?php

namespace Database\Seeders;

use App\Models\Member;
use App\Models\Plan;
use App\Models\User;
use App\Services\PaymentService;
use Illuminate\Database\Seeder;

/** Example data to try the app with. Never run this on the real database. */
class DatabaseSeeder extends Seeder
{
    public function run(PaymentService $payments): void
    {
        $admin = User::factory()->create([
            'name' => 'Demo Admin',
            'email' => 'demo@example.com',
            'password' => 'demo12345',
        ]);
        User::factory()->create([
            'name' => 'Demo Coach',
            'email' => 'coach@example.com',
            'password' => 'demo12345',
            'role' => User::COACH,
        ]);
        $plans = [
            Plan::factory()->create(),
            Plan::factory()->create(['name' => 'شهري', 'price' => 2_700_000, 'currency' => 'LBP']),
            Plan::factory()->create(['name' => 'Day pass', 'price' => 5, 'duration_unit' => 'day']),
        ];

        foreach (['سارة حداد', 'Omar Khoury', 'أحمد نصر', 'Maya Saad', 'Karim Aoun', 'لينا فارس'] as $i => $name) {
            $member = Member::factory()->create(['name' => $name]);
            $plan = $plans[$i % count($plans)];
            $firstDay = today()->subDays($i * 9)->toDateString();
            $subscription = $member->subscriptions()->create([
                'plan_id' => $plan->id,
                'price' => $plan->price,
                'currency' => $plan->currency,
                'starts_on' => $firstDay,
                'ends_on' => $plan->lastDay($firstDay),
            ]);
            if ($i === 1) {
                User::factory()->create([
                    'name' => $name,
                    'email' => 'client@example.com',
                    'password' => 'demo12345',
                    'role' => User::CLIENT,
                    'member_id' => $member->id,
                ]);
            }
            // Every other member still owes half.
            $payments->record($subscription, [
                'amount' => (float) $plan->price / ($i % 2 + 1),
                'currency' => $plan->currency,
                'method' => $i % 2 ? 'card' : 'cash',
                'paid_on' => $firstDay,
            ], $admin);
        }
    }
}
