<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** Also needs the sum of the payments. */
class SubscriptionResource extends SubscriptionDatesResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'price' => (float) $this->price,
            'currency' => $this->currency,
            'paid' => (float) $this->payments_sum_amount,
        ];
    }
}
