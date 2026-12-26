<?php

namespace App\Http\Resources;

use App\Models\Member;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Member */
class EndingMembershipResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'ends_on' => $this->ends_on,
            // Negative once the membership has ended.
            'days_left' => (int) round(today()->diffInDays(CarbonImmutable::parse($this->ends_on))),
        ];
    }
}
