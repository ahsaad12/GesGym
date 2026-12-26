<?php

namespace App\Http\Resources;

use App\Models\Plan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Plan */
class PlanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'price' => (float) $this->price,
            'currency' => $this->currency,
            'duration_count' => $this->duration_count,
            'duration_unit' => $this->duration_unit,
            'class_count' => $this->class_count,
            'is_active' => $this->is_active,
        ];
    }
}
