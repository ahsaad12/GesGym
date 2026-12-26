<?php

namespace App\Http\Requests;

use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

class PackageCoachRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', Subscription::class);
    }

    public function rules(): array
    {
        return ['coach_id' => ['required', 'integer', User::existingCoach()]];
    }
}
