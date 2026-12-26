<?php

namespace App\Http\Resources;

use App\Models\Subscription;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A subscription without anything about money. Needs the plan, coach and number of classes. @mixin Subscription */
class SubscriptionDatesResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'plan_name' => $this->plan->name,
            'starts_on' => $this->starts_on->toDateString(),
            'ends_on' => $this->ends_on->toDateString(),
            'status' => $this->status(),
            // For packages of private classes. The others have no class_count and no coach.
            'class_count' => $this->class_count,
            'classes_done' => $this->classes_count,
            'coach' => $this->coach?->name,
            'class_days' => $this->whenLoaded('classes', fn () => $this->classes->map(
                fn ($class) => $class->held_on->toDateString(),
            )),
        ];
    }
}
