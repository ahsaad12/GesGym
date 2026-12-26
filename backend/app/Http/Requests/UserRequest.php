<?php

namespace App\Http\Requests;

use App\Models\Member;
use App\Models\User;
use App\Rules\FitsBcrypt;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Adds a user, or changes one. Staff can switch roles; a client always stays with their member. */
class UserRequest extends FormRequest
{
    public function rules(): array
    {
        /** @var User|null $user */
        $user = $this->route('user');
        $isClient = $user ? ! $user->isStaff() : $this->input('role') === User::CLIENT;
        $isSelf = $user?->is($this->user()) ?? false;

        return [
            'role' => ['required', match (true) {
                $isSelf => Rule::in([$user->role]),
                $user === null => Rule::in(User::ROLES),
                $isClient => Rule::in([User::CLIENT]),
                default => Rule::in(User::STAFF),
            }],
            'email' => ['required', 'string', 'email:filter', 'max:190', Rule::unique('users')->ignore($user)],
            // Nobody can lock themselves out, so there is always an admin left.
            'is_active' => ['required', 'boolean:strict', ...($isSelf ? ['accepted'] : [])],
            ...($isClient ? [] : ['name' => ['required', 'string', 'max:100']]),
            ...($isClient && ! $user ? [
                'member_id' => ['required', 'integer', Rule::exists('members', 'id'), Rule::unique('users')],
            ] : []),
            // Your own password is changed on the account page, which asks for the current one.
            ...($isSelf ? [] : [
                'password' => [$user ? 'nullable' : 'required', 'string', 'min:8', new FitsBcrypt],
            ]),
        ];
    }

    /** @return array<string, mixed> what to store */
    public function values(): array
    {
        $values = $this->validated();
        if (isset($values['member_id'])) {
            $values['name'] = Member::findOrFail($values['member_id'])->name;
        }
        if (isset($values['password'])) {
            $values['must_change_password'] = true;
        } else {
            unset($values['password']);
        }

        return $values;
    }
}
