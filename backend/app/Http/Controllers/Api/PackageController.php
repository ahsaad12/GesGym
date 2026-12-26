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
use App\Support\TextSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Packages of private classes. They are sold as subscriptions; here their classes are recorded. */
class PackageController extends Controller
{
    /** All packages for admins, and only their own for coaches. Those that end first come first. */
    public function index(PackageListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewPackages', Subscription::class);
        $user = $request->user();

        $query = Subscription::packages()
            ->join('members', 'members.id', '=', 'subscriptions.member_id')
            ->select('subscriptions.*')
            ->with(['member', 'plan', 'coach'])->withCount('classes');
        TextSearch::apply($query, ['members.name', 'members.phone'], $request->search());
        if ($state = $request->validated('state')) {
            $state === 'open' ? $query->open() : $query->whereNot(fn ($q) => $q->open());
        }
        if ($coachId = $user->isAdmin() ? $request->validated('coach_id') : $user->id) {
            $query->where('subscriptions.coach_id', $coachId);
        }
        if ([$column, $direction] = $request->sort()) {
            $query->orderBy($column, $direction);
        }

        return PackageResource::collection(
            $query->orderBy('subscriptions.ends_on')->orderBy('subscriptions.id')->paginate($request->perPage()),
        )->additional($user->isAdmin() ? ['filters' => [
            'coaches' => User::has('packages')->orderBy('name')->orderBy('id')->get(['id', 'name']),
        ]] : []);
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
}
