<?php

namespace App\Http\Resources;

use App\Models\Member;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A member in a list. MemberDetailResource has the rest. @mixin Member */
class MemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'membership' => $this->membershipStatus(),
            'plans' => $this->planNames(),
            'ends_on' => $this->ends_on,
            'subscription_ids' => $this->editableSubscriptionIds(),
        ];
    }
}
