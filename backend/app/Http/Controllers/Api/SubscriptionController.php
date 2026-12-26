<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\SubscriptionListRequest;
use App\Http\Requests\SubscriptionRequest;
use App\Http\Requests\SubscriptionUpdateRequest;
use App\Http\Resources\MemberSubscriptionResource;
use App\Http\Resources\SubscriptionResource;
use App\Models\Member;
use App\Models\Plan;
use App\Models\Subscription;
use App\Support\Money;
use App\Support\TextSearch;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class SubscriptionController extends Controller
{
    /** The subscriptions of all members, the newest first. */
    public function index(SubscriptionListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Subscription::class);

        $query = Subscription::with('member')
            ->join('members', 'members.id', '=', 'subscriptions.member_id')
            ->select('subscriptions.*');
        TextSearch::apply($query, ['members.name', 'members.phone'], $request->search());
        if ($status = $request->validated('status')) {
            $query->withStatus($status);
        }
        if ($planId = $request->validated('plan_id')) {
            $query->where('subscriptions.plan_id', $planId);
        }
        if ($payment = $request->validated('payment')) {
            $query->whereRaw('subscriptions.price '.($payment === 'unpaid' ? '>' : '<=').' (
                SELECT COALESCE(SUM(payments.amount), 0) FROM payments
                WHERE payments.subscription_id = subscriptions.id)');
        }
        if ([$column, $direction] = $request->sort()) {
            $query->orderBy($column, $direction);
        }

        return MemberSubscriptionResource::collection($query->forDisplay()->paginate($request->perPage()))
            ->additional(['filters' => [
                'plans' => Plan::has('subscriptions')->orderBy('name')->orderBy('id')->get(['id', 'name']),
            ]]);
    }

    public function show(Subscription $subscription): MemberSubscriptionResource
    {
        Gate::authorize('view', $subscription);

        return $this->withMember($subscription);
    }

    public function update(SubscriptionUpdateRequest $request, Subscription $subscription): MemberSubscriptionResource
    {
        $subscription = DB::transaction(function () use ($request, $subscription) {
            // The lock keeps a payment made at the same moment from exceeding the new price.
            $subscription = Subscription::lockForUpdate()->findOrFail($subscription->id);
            if (Money::toCents($request->validated('price')) < Money::toCents($subscription->payments()->sum('amount'))) {
                throw ValidationException::withMessages(['price' => __('validation.price_below_paid')]);
            }
            $subscription->update($request->validated());

            return $subscription;
        });

        return $this->withMember($subscription);
    }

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

    private function withMember(Subscription $subscription): MemberSubscriptionResource
    {
        return new MemberSubscriptionResource(
            $subscription->load(['member', 'plan', 'coach'])->loadCount('classes')->loadSum('payments', 'amount'),
        );
    }
}
