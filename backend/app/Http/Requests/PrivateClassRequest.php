<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PrivateClassRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('teach', $this->route('package'));
    }

    /** A class was held while the package was valid, and not in the future. */
    public function rules(): array
    {
        $package = $this->route('package');
        $lastDay = min($package->ends_on->toDateString(), today()->toDateString());

        return ['held_on' => [
            'bail', 'required', 'date_format:Y-m-d',
            'after_or_equal:'.$package->starts_on->toDateString(),
            'before_or_equal:'.$lastDay,
        ]];
    }
}
