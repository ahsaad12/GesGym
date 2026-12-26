<?php

namespace App\Http\Requests;

use App\Support\Groups;
use Illuminate\Validation\Rule;

class PackageListRequest extends ListRequest
{
    public function rules(): array
    {
        return parent::rules() + [
            'state' => ['nullable', Rule::in(['open', 'finished'])],
            'coach_id' => ['nullable', 'integer', 'min:1'],
        ];
    }

    protected function sortColumns(): array
    {
        return ['member_name' => 'members.name', 'ends_on' => 'subscriptions.ends_on'];
    }

    protected function groupColumns(): array
    {
        return [
            'coach' => 'coaches.name',
            'plan_name' => 'plans.name',
            'ends_on' => Groups::month('subscriptions.ends_on'),
        ];
    }
}
