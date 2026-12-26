<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Support\Arr;

/** A payment as the client who made it sees it. */
class OwnPaymentResource extends PaymentResource
{
    public function toArray(Request $request): array
    {
        return Arr::only(parent::toArray($request), [
            'id', 'plan_name', 'amount', 'currency', 'paid_amount', 'paid_currency', 'exchange_rate', 'method', 'paid_on',
        ]);
    }
}
