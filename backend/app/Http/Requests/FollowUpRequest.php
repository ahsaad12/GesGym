<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FollowUpRequest extends FormRequest
{
    public function rules(): array
    {
        return ['days' => ['nullable', 'integer', 'between:1,90']];
    }

    public function days(): int
    {
        return (int) ($this->validated('days') ?? 7);
    }
}
