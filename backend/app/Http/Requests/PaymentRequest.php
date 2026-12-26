<?php

namespace App\Http\Requests;

use App\Models\Payment;
use App\Rules\Amount;
use App\Support\Money;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PaymentRequest extends FormRequest
{
    public function rules(): array
    {
        $isConverted = $this->input('currency') !== $this->route('subscription')->currency;

        return [
            'amount' => ['required', new Amount(minCents: 1)],
            'currency' => ['required', Rule::in(Money::CURRENCIES)],
            'exchange_rate' => [Rule::requiredIf($isConverted), 'nullable', 'integer', 'between:1,'.Money::MAX_RATE],
            'method' => ['required', Rule::in(Payment::METHODS)],
            'paid_on' => ['required', 'date_format:Y-m-d', 'after:1899-12-31', 'before:2100-01-01'],
        ];
    }
}
