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
use App\Support\Csv;
use App\Support\Groups;
use App\Support\Money;
use App\Support\TextSearch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SubscriptionController extends Controller
{
    /** The subscriptions of all members, the newest first. */
    public function index(SubscriptionListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Subscription::class);

        return MemberSubscriptionResource::collection($this->subscriptions($request)->forDisplay()->paginate($request->perPage()))
            ->additional(['filters' => [
                'plans' => Plan::has('subscriptions')->orderBy('name')->orderBy('id')->get(['id', 'name']),
            ]]);
    }

    /** The size, price and debt of each group, on all pages. */
    public function groups(SubscriptionListRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Subscription::class);

        return Groups::answer($this->subscriptions($request), $request, [
            'price' => ['subscriptions.currency', 'subscriptions.price'],
            'due' => ['subscriptions.currency', 'subscriptions.price - COALESCE((SELECT SUM(payments.amount)
                FROM payments WHERE payments.subscription_id = subscriptions.id), 0)'],
        ]);
    }

    /** All subscriptions that match the search and filters, on all pages. */
    public function export(SubscriptionListRequest $request): StreamedResponse
    {
        Gate::authorize('viewAny', Subscription::class);
        $amounts = fn (string $name) => array_map(fn (string $currency) => __("csv.$name")." ($currency)", Money::CURRENCIES);

        return Csv::download('subscriptions', [
            __('csv.member'), __('csv.plan'), __('csv.first_day'), __('csv.last_day'), __('csv.status'),
            ...$amounts('price'), ...$amounts('owes'),
        ], $this->subscriptions($request)->forDisplay(), function (Subscription $subscription) {
            // Each currency has its own column, so a spreadsheet never adds them up.
            $inColumns = fn (float $amount) => array_map(
                fn (string $currency) => $subscription->currency === $currency ? $amount : null,
                Money::CURRENCIES,
            );

            return [
                $subscription->member->name,
                $subscription->plan->name,
                $subscription->starts_on->toDateString(),
                $subscription->ends_on->toDateString(),
                __("csv.statuses.{$subscription->status()}"),
                ...$inColumns((float) $subscription->price),
                ...$inColumns(round($subscription->price - $subscription->payments_sum_amount, 2)),
            ];
        });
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

    /** @return Builder<Subscription> */
    private function subscriptions(SubscriptionListRequest $request): Builder
    {
        $query = Subscription::with('member')
            ->join('members', 'members.id', '=', 'subscriptions.member_id')
            ->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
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
        $request->narrow($query);
        if ([$column, $direction] = $request->sort()) {
            $query->orderBy($column, $direction);
        }

        return $query;
    }
}
