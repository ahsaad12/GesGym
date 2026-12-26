<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PlanRequest;
use App\Http\Resources\PlanResource;
use App\Models\Plan;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class PlanController extends Controller
{
    /** All plans at once: a gym has only a few, and forms need the whole list. */
    public function index(): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Plan::class);

        return PlanResource::collection(Plan::orderByDesc('is_active')->orderBy('name')->orderBy('id')->get());
    }

    public function store(PlanRequest $request): PlanResource
    {
        Gate::authorize('create', Plan::class);

        return new PlanResource(Plan::create($request->validated()));
    }

    public function update(PlanRequest $request, Plan $plan): PlanResource
    {
        Gate::authorize('update', $plan);
        $plan->update($request->validated());

        return new PlanResource($plan);
    }

    public function destroy(Plan $plan): Response
    {
        Gate::authorize('delete', $plan);
        $plan->delete();

        return response()->noContent();
    }
}
