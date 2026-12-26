<?php

namespace App\Http\Requests;

use App\Models\Member;
use App\Support\Groups;
use Illuminate\Validation\Rule;

class MemberListRequest extends ListRequest
{
    public function rules(): array
    {
        return parent::rules() + [
            'membership' => ['nullable', Rule::in(Member::MEMBERSHIPS)],
            'plan_id' => ['nullable', 'integer', 'min:1'],
            'without_login' => ['nullable', 'boolean'],
        ];
    }

    protected function sortColumns(): array
    {
        return ['name' => 'name', 'phone' => 'phone', 'email' => 'email', 'ends_on' => 'ends_on'];
    }

    protected function groupColumns(): array
    {
        return [
            'membership' => Member::membershipSql(),
            'plans' => Member::planNamesSql(),
            'ends_on' => Groups::month('(SELECT MAX(ends_on) FROM subscriptions
                WHERE subscriptions.member_id = members.id AND subscriptions.class_count IS NULL)'),
        ];
    }
}
