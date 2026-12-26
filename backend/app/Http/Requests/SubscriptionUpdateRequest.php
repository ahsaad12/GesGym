<?php

namespace App\Http\Requests;

use App\Rules\Amount;
use Illuminate\Foundation\Http\FormRequest;

/** Changes the dates and price. SubscriptionController compares the price with what was paid. */
class SubscriptionUpdateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('subscription'));
    }

    protected function prepareForValidation(): void
    {
        // The currency stays, and decides whether the price may have decimals.
        $this->merge(['currency' => $this->route('subscription')->currency]);
    }

    public function rules(): array
    {
        $classes = $this->route('subscription')->classes()->reorder();
        $firstClass = $classes->min('held_on');
        $lastClass = $classes->max('held_on');

        return [
            'price' => ['required', new Amount],
            'starts_on' => [
                'bail', 'required', 'date_format:Y-m-d', 'after:1899-12-31',
                // The classes already given stay inside the dates.
                ...($firstClass ? ["before_or_equal:$firstClass"] : []),
            ],
            'ends_on' => [
                'bail', 'required', 'date_format:Y-m-d', 'after_or_equal:starts_on', 'before:2200-01-01',
                ...($lastClass ? ["after_or_equal:$lastClass"] : []),
            ],
        ];
    }
}
