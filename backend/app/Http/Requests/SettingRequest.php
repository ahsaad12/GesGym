<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** The name of the gym, and a new logo or the wish to remove it. Without either the logo stays. */
class SettingRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:40'],
            // No SVG: those files can contain scripts.
            'logo' => ['nullable', 'bail', 'file', 'max:1024', 'mimes:png,jpg,webp', 'dimensions:max_width=3000,max_height=3000'],
            'remove_logo' => ['boolean'],
        ];
    }
}
