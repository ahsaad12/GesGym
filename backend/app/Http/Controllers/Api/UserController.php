<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\UserListRequest;
use App\Http\Requests\UserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/** Who can sign in. The routes let only admins in, before anything is validated. */
class UserController extends Controller
{
    public function index(UserListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', User::class);

        $query = User::search($request->search());
        if ($role = $request->validated('role')) {
            $query->where('role', $role);
        }
        if ([$column, $direction] = $request->sort()) {
            $query->orderBy($column, $direction);
        }

        return UserResource::collection($query->orderBy('name')->orderBy('id')->paginate($request->perPage()));
    }

    public function store(UserRequest $request): UserResource
    {
        Gate::authorize('create', User::class);

        return new UserResource(User::create($request->values()));
    }

    public function show(User $user): UserResource
    {
        Gate::authorize('view', $user);

        return new UserResource($user);
    }

    /** A new password or a block also ends the sessions this user has open. */
    public function update(UserRequest $request, User $user): UserResource
    {
        Gate::authorize('update', $user);
        $user->update($request->values());

        return new UserResource($user);
    }

    public function destroy(Request $request, User $user): Response
    {
        Gate::authorize('delete', $user);
        if ($user->is($request->user())) {
            throw new ApiException(409, 'own_account', 'You cannot delete your own login.');
        }
        $user->delete();

        return response()->noContent();
    }
}
