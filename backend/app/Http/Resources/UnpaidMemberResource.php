<?php

namespace App\Http\Resources;

use App\Models\Member;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Member */
class UnpaidMemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'since' => $this->since,
            'balance' => ['USD' => (float) $this->balance_usd, 'LBP' => (float) $this->balance_lbp],
        ];
    }
}
