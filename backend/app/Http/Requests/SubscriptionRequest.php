<?php

namespace App\Http\Requests;

use App\Models\Plan;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubscriptionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'plan_id' => ['required', 'integer', 'min:1'],
            'starts_on' => ['required', 'date_format:Y-m-d', 'after:1899-12-31', 'before:2100-01-01'],
            // Only for plans with private classes.
            'coach_id' => [
                Rule::requiredIf(fn () => $this->sellsClasses()), 'nullable', 'integer', User::existingCoach(),
            ],
        ];
    }

    private function sellsClasses(): bool
    {
        return Plan::whereKey($this->integer('plan_id'))->whereNotNull('class_count')->exists();
    }
}
