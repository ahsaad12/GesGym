<?php

namespace App\Http\Requests;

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
}
