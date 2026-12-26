<?php

namespace App\Http\Resources;

use App\Models\Subscription;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A member's package of private classes, without its price because coaches see it. @mixin Subscription */
class PackageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'member_id' => $this->member_id,
            'member_name' => $this->member->name,
            'member_phone' => $this->member->phone,
            'plan_name' => $this->plan->name,
            'coach_id' => $this->coach_id,
            'coach' => $this->coach->name,
            'starts_on' => $this->starts_on->toDateString(),
            'ends_on' => $this->ends_on->toDateString(),
            'status' => $this->status(),
            'class_count' => $this->class_count,
            'classes_done' => $this->classes_count,
            'classes' => $this->whenLoaded('classes', fn () => $this->classes->map(fn ($class) => [
                'id' => $class->id,
                'held_on' => $class->held_on->toDateString(),
                'recorded_by' => $class->recorder->name,
            ])),
        ];
    }
}
