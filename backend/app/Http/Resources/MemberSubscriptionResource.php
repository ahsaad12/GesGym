<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** A subscription outside the page of its member. Also needs the member. */
class MemberSubscriptionResource extends SubscriptionResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'member_id' => $this->member_id,
            'member_name' => $this->member->name,
        ];
    }
}
