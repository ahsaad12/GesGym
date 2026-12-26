<?php

namespace App\Http\Requests;

use App\Models\Subscription;
use App\Support\Groups;
use Illuminate\Validation\Rule;

class SubscriptionListRequest extends ListRequest
{
    public function rules(): array
    {
        return parent::rules() + [
            'status' => ['nullable', Rule::in(['active', 'upcoming', 'expired'])],
            'plan_id' => ['nullable', 'integer', 'min:1'],
            'payment' => ['nullable', Rule::in(['paid', 'unpaid'])],
        ];
    }

    protected function sortColumns(): array
    {
        return [
            'member_name' => 'members.name',
            'starts_on' => 'subscriptions.starts_on',
            'ends_on' => 'subscriptions.ends_on',
        ];
    }

    protected function groupColumns(): array
    {
        return [
            'plan_name' => 'plans.name',
            'status' => Subscription::statusSql(),
            'starts_on' => Groups::month('subscriptions.starts_on'),
            'ends_on' => Groups::month('subscriptions.ends_on'),
        ];
    }
}
