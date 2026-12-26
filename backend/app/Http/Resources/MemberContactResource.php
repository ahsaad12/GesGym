<?php

namespace App\Http\Resources;

use App\Models\Member;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** What a coach sees of a member. MemberDetailResource has the rest. @mixin Member */
class MemberContactResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'subscriptions' => SubscriptionDatesResource::collection($this->subscriptions),
        ];
    }
}
