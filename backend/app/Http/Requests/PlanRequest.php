<?php

namespace App\Http\Requests;

use App\Rules\Amount;
use App\Support\Money;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PlanRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'price' => ['required', new Amount],
            'currency' => ['required', Rule::in(Money::CURRENCIES)],
            'duration_count' => ['required', 'integer', 'between:1,1000'],
            'duration_unit' => ['required', Rule::in(['day', 'month'])],
            'class_count' => ['nullable', 'integer', 'between:1,1000'],
            'is_active' => ['required', 'boolean:strict'],
        ];
    }
}
