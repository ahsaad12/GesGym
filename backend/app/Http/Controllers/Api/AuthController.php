<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UserResource;
use App\Support\PasswordAttempts;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(LoginRequest $request): UserResource
    {
        $attempts = new PasswordAttempts($request->validated('email'), $request->ip());
        $attempts->ensureAllowed();

        if (! Auth::guard('web')->attempt([...$request->validated(), 'is_active' => true])) {
            $attempts->failed();
            throw new ApiException(401, 'invalid_credentials', 'Incorrect email or password.');
        }

        $attempts->succeeded();
        $request->session()->regenerate();

        return new UserResource(Auth::guard('web')->user());
    }

    public function logout(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function user(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    /** Sanctum signs out every other browser, because their sessions hold the old password's hash. */
    public function changePassword(ChangePasswordRequest $request): UserResource
    {
        $request->user()->update([
            'password' => $request->validated('new_password'),
            'must_change_password' => false,
        ]);
        $request->session()->regenerate();

        return new UserResource($request->user());
    }
}
