<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\PackageCoachRequest;
use App\Http\Requests\PackageListRequest;
use App\Http\Requests\PrivateClassRequest;
use App\Http\Resources\PackageResource;
use App\Models\PrivateClass;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Csv;
use App\Support\Groups;
use App\Support\TextSearch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Packages of private classes. They are sold as subscriptions; here their classes are recorded. */
class PackageController extends Controller
{
    /** All packages for admins, and only their own for coaches. Those that end first come first. */
    public function index(PackageListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewPackages', Subscription::class);

        return PackageResource::collection(
            $this->packages($request)->with(['member', 'plan', 'coach'])->withCount('classes')->paginate($request->perPage()),
        )->additional($request->user()->isAdmin() ? ['filters' => [
            'coaches' => User::has('packages')->orderBy('name')->orderBy('id')->get(['id', 'name']),
        ]] : []);
    }

    /** The size of each group, on all pages. */
    public function groups(PackageListRequest $request): JsonResponse
    {
        Gate::authorize('viewPackages', Subscription::class);

        return Groups::answer($this->packages($request), $request);
    }

    /** All packages that match the search and filters, on all pages. For admins only. */
    public function export(PackageListRequest $request): StreamedResponse
    {
        Gate::authorize('viewAny', Subscription::class);

        return Csv::download('private-classes', [
            __('csv.member'), __('csv.phone'), __('csv.coach'), __('csv.plan'),
            __('csv.classes'), __('csv.classes_left'), __('csv.last_day'),
        ], $this->packages($request)->with(['member', 'plan', 'coach'])->withCount('classes'), fn (Subscription $package) => [
            $package->member->name,
            $package->member->phone,
            $package->coach->name,
            $package->plan->name,
            $package->class_count,
            $package->class_count - $package->classes_count,
            $package->ends_on->toDateString(),
        ]);
    }

    public function show(Subscription $package): PackageResource
    {
        Gate::authorize('teach', $package);

        return $this->details($package);
    }

    public function changeCoach(PackageCoachRequest $request, Subscription $package): PackageResource
    {
        $package->update($request->validated());

        return $this->details($package);
    }

    public function storeClass(PrivateClassRequest $request, Subscription $package): PackageResource
    {
        DB::transaction(function () use ($request, $package) {
            // Two people recording the last class at the same time must not both succeed.
            Subscription::whereKey($package->id)->lockForUpdate()->first();
            if ($package->classes()->count() >= $package->class_count) {
                throw new ApiException(422, 'no_classes_left', 'All classes of this package are done.');
            }
            $package->classes()->create($request->validated() + ['recorded_by' => $request->user()->id]);
        });

        return $this->details($package);
    }

    public function destroyClass(PrivateClass $privateClass): Response
    {
        Gate::authorize('delete', $privateClass);
        $privateClass->delete();

        return response()->noContent();
    }

    /** Who can be chosen for a package. */
    public function coaches(): JsonResponse
    {
        Gate::authorize('create', Subscription::class);

        return response()->json(['data' => User::activeCoaches()->orderBy('name')->orderBy('id')->get(['id', 'name'])]);
    }

    private function details(Subscription $package): PackageResource
    {
        return new PackageResource($package->load(['member', 'plan', 'coach', 'classes.recorder'])->loadCount('classes'));
    }

    /** @return Builder<Subscription> */
    private function packages(PackageListRequest $request): Builder
    {
        $user = $request->user();

        $query = Subscription::packages()
            ->join('members', 'members.id', '=', 'subscriptions.member_id')
            ->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
            ->leftJoin('users AS coaches', 'coaches.id', '=', 'subscriptions.coach_id')
            ->select('subscriptions.*');
        TextSearch::apply($query, ['members.name', 'members.phone'], $request->search());
        if ($state = $request->validated('state')) {
            $state === 'open' ? $query->open() : $query->whereNot(fn ($q) => $q->open());
        }
        if ($coachId = $user->isAdmin() ? $request->validated('coach_id') : $user->id) {
            $query->where('subscriptions.coach_id', $coachId);
        }
        $request->narrow($query);
        if ([$column, $direction] = $request->sort()) {
            $query->orderBy($column, $direction);
        }

        return $query->orderBy('subscriptions.ends_on')->orderBy('subscriptions.id');
    }
}
