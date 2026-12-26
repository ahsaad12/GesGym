<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OwnPaymentResource;
use App\Http\Resources\SubscriptionResource;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** What a client sees: only their own subscriptions and payments, newest first. */
class MembershipController extends Controller
{
    public function __invoke(Request $request): JsonResource
    {
        $member = $request->user()->member()->with(['subscriptions' => fn ($query) => $query->forDisplay()->with('classes')])->firstOrFail();

        return new JsonResource([
            'name' => $member->name,
            'subscriptions' => SubscriptionResource::collection($member->subscriptions),
            'payments' => OwnPaymentResource::collection(Payment::ofMember($member)->get()),
        ]);
    }
}
