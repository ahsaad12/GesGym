<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\SubscriptionRequest;
use App\Http\Resources\SubscriptionResource;
use App\Models\Member;
use App\Models\Plan;
use App\Models\Subscription;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class SubscriptionController extends Controller
{
    public function store(SubscriptionRequest $request, Member $member): SubscriptionResource
    {
        Gate::authorize('create', Subscription::class);

        $plan = Plan::where('is_active', true)->find($request->validated('plan_id'))
            ?? throw new ApiException(422, 'plan_not_for_sale', 'This plan is not for sale.');
        $firstDay = $request->validated('starts_on');
        $subscription = $member->subscriptions()->create([
            'plan_id' => $plan->id,
            'price' => $plan->price,
            'currency' => $plan->currency,
            'starts_on' => $firstDay,
            'ends_on' => $plan->lastDay($firstDay),
            'class_count' => $plan->class_count,
            'coach_id' => $plan->class_count ? $request->validated('coach_id') : null,
        ]);

        return new SubscriptionResource($subscription->load(['plan', 'coach'])->loadCount('classes')->loadSum('payments', 'amount'));
    }

    public function destroy(Subscription $subscription): Response
    {
        Gate::authorize('delete', $subscription);
        $subscription->delete();

        return response()->noContent();
    }
}
