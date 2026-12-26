<?php

namespace App\Http\Requests;

use App\Models\Payment;
use App\Support\Groups;
use Illuminate\Validation\Rule;

class PaymentListRequest extends ListRequest
{
    public function rules(): array
    {
        return parent::rules() + [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d'],
            'plan_id' => ['nullable', 'integer'],
            'method' => ['nullable', Rule::in(Payment::METHODS)],
            'recorded_by' => ['nullable', 'integer'],
        ];
    }

    protected function sortColumns(): array
    {
        return [
            'paid_on' => 'payments.paid_on',
            'member_name' => 'members.name',
            'plan_name' => 'plans.name',
            'method' => 'payments.method',
            'recorded_by' => 'users.name',
            'USD' => 'USD',
            'LBP' => 'LBP',
        ];
    }

    protected function groupColumns(): array
    {
        return [
            'paid_on' => Groups::month('payments.paid_on'),
            'plan_name' => 'plans.name',
            'method' => 'payments.method',
            'recorded_by' => 'users.name',
        ];
    }
}
