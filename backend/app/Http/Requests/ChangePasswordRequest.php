<?php

namespace App\Http\Requests;

use App\Rules\FitsBcrypt;
use App\Support\PasswordAttempts;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Validator;

class ChangePasswordRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'current_password' => ['required', 'string', 'max:1000'],
            'new_password' => ['required', 'string', 'min:8', new FitsBcrypt, 'different:current_password'],
        ];
    }

    /** Counted like logins, so a browser left open cannot be used to guess the password. */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $attempts = new PasswordAttempts($this->user()->email, $this->ip());
            $attempts->ensureAllowed();
            if (Hash::check($this->input('current_password'), $this->user()->password)) {
                $attempts->succeeded();
            } else {
                $attempts->failed();
                $validator->errors()->add('current_password', __('validation.current_password'));
            }
        }];
    }
}
