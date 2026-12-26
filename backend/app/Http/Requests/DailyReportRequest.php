<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DailyReportRequest extends FormRequest
{
    public function rules(): array
    {
        return ['date' => ['required', 'date_format:Y-m-d', 'after:1899-12-31', 'before:2100-01-01']];
    }
}
