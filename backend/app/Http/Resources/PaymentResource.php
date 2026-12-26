<?php

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Everything a receipt needs. Load the payments with Payment::detailed(). @mixin Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'member_id' => $this->member_id,
            'member_name' => $this->member_name,
            'member_phone' => $this->member_phone,
            'plan_name' => $this->plan_name,
            'starts_on' => $this->starts_on,
            'ends_on' => $this->ends_on,
            'amount' => (float) $this->amount,
            'currency' => $this->currency,
            'paid_amount' => (float) $this->paid_amount,
            'paid_currency' => $this->paid_currency,
            'exchange_rate' => $this->exchange_rate,
            'subscription_due' => (float) $this->subscription_due,
            'method' => $this->method,
            'paid_on' => $this->paid_on->toDateString(),
            'recorded_by' => $this->recorder_name,
        ];
    }
}
