<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Validation\Rule;

class UserListRequest extends ListRequest
{
    public function rules(): array
    {
        return parent::rules() + ['role' => ['nullable', Rule::in(User::ROLES)]];
    }

    protected function sortColumns(): array
    {
        return ['name' => 'name', 'email' => 'email', 'role' => 'role'];
    }

    protected function groupColumns(): array
    {
        return [
            'role' => 'users.role',
            'access' => User::accessSql(),
        ];
    }
}
