<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\MemberListRequest;
use App\Http\Requests\MemberRequest;
use App\Http\Resources\MemberContactResource;
use App\Http\Resources\MemberDetailResource;
use App\Http\Resources\MemberResource;
use App\Http\Resources\PaymentResource;
use App\Models\Member;
use App\Models\Payment;
use App\Models\Plan;
use App\Support\Csv;
use App\Support\Groups;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MemberController extends Controller
{
    public function index(MemberListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Member::class);

        return MemberResource::collection($this->members($request)->paginate($request->perPage()))
            // Only plans that someone is on.
            ->additional(['filters' => [
                'plans' => Plan::whereHas('subscriptions', fn ($query) => $query->notEnded())
                    ->orderBy('name')->orderBy('id')->get(['id', 'name']),
            ]]);
    }

    /** The size of each group, on all pages. */
    public function groups(MemberListRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Member::class);

        return Groups::answer($this->members($request), $request);
    }

    /** All members that match the search and filter, on all pages. */
    public function export(MemberListRequest $request): StreamedResponse
    {
        Gate::authorize('export', Member::class);

        return Csv::download('members', [
            __('csv.name'), __('csv.phone'), __('csv.email'), __('csv.membership'), __('csv.plan'), __('csv.last_day'),
        ], $this->members($request), fn (Member $member) => [
            $member->name,
            $member->phone,
            $member->email,
            __("csv.memberships.{$member->membershipStatus()}"),
            implode(', ', $member->planNames()),
            $member->ends_on,
        ]);
    }

    public function store(MemberRequest $request): MemberDetailResource
    {
        Gate::authorize('create', Member::class);

        return new MemberDetailResource(Member::create($request->validated()));
    }

    /** One member with their subscriptions and, for admins, payments. */
    public function show(Member $member): MemberDetailResource|MemberContactResource
    {
        Gate::authorize('view', $member);

        $member->load(['subscriptions' => fn ($query) => $query->forDisplay()]);
        if (Gate::denies('viewPrivate', $member)) {
            return new MemberContactResource($member);
        }

        return (new MemberDetailResource($member->load('user')))->additional([
            'payments' => PaymentResource::collection(Payment::ofMember($member)->get()),
            // Suggested when the next payment needs a rate.
            'last_exchange_rate' => Payment::whereNotNull('exchange_rate')->latest('id')->value('exchange_rate'),
        ]);
    }

    public function update(MemberRequest $request, Member $member): MemberDetailResource
    {
        Gate::authorize('update', $member);
        $member->update($request->validated());
        $member->user?->update(['name' => $member->name]);

        return new MemberDetailResource($member);
    }

    public function destroy(Member $member): Response
    {
        Gate::authorize('delete', $member);
        $member->delete();

        return response()->noContent();
    }

    /** @return Builder<Member> */
    private function members(MemberListRequest $request): Builder
    {
        $query = Member::withMembership()
            ->with(['runningSubscriptions.plan', 'latestSubscription'])
            ->search($request->search())
            ->membership($request->validated('membership'));
        if ($planId = $request->validated('plan_id')) {
            $query->whereHas('runningSubscriptions', fn ($subscriptions) => $subscriptions->where('plan_id', $planId));
        }
        if ($request->boolean('without_login')) {
            $query->doesntHave('user');
        }

        $request->narrow($query);

        if ([$column, $direction] = $request->sort()) {
            // Members without an email or a subscription come last in both directions.
            $query->orderByRaw("$column IS NULL")->orderBy($column, $direction);
        }

        return $query->orderBy('name')->orderBy('id');
    }
}
