<?php

namespace Database\Factories;

use App\Models\Plan;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Plan> */
class PlanFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'Monthly',
            'price' => 30,
            'currency' => 'USD',
            'duration_count' => 1,
            'duration_unit' => 'month',
            'is_active' => true,
        ];
    }
}
