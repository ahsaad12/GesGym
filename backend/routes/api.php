<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FollowUpController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\MembershipController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\EnsureAccountIsReady;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/logout', [AuthController::class, 'logout']);
Route::get('/settings', [SettingController::class, 'show']);
Route::get('/settings/logo', [SettingController::class, 'logo']);

Route::middleware(['auth:sanctum', EnsureAccountIsReady::class])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::put('/user/password', [AuthController::class, 'changePassword']);

    Route::get('/members/export', [MemberController::class, 'export']);
    Route::get('/members/groups', [MemberController::class, 'groups']);
    Route::apiResource('members', MemberController::class);
    Route::apiResource('plans', PlanController::class)->except('show');

    Route::post('/members/{member}/subscriptions', [SubscriptionController::class, 'store']);
    Route::get('/subscriptions/export', [SubscriptionController::class, 'export']);
    Route::get('/subscriptions/groups', [SubscriptionController::class, 'groups']);
    Route::apiResource('subscriptions', SubscriptionController::class)->except('store');

    // A package is a subscription with private classes. AppServiceProvider finds it.
    Route::get('/coaches', [PackageController::class, 'coaches']);
    Route::get('/packages', [PackageController::class, 'index']);
    Route::get('/packages/export', [PackageController::class, 'export']);
    Route::get('/packages/groups', [PackageController::class, 'groups']);
    Route::get('/packages/{package}', [PackageController::class, 'show']);
    Route::put('/packages/{package}/coach', [PackageController::class, 'changeCoach']);
    Route::post('/packages/{package}/classes', [PackageController::class, 'storeClass']);
    Route::delete('/private-classes/{privateClass}', [PackageController::class, 'destroyClass']);

    Route::get('/payments/export', [PaymentController::class, 'export']);
    Route::get('/payments/groups', [PaymentController::class, 'groups']);
    Route::get('/payments', [PaymentController::class, 'index']);
    Route::post('/subscriptions/{subscription}/payments', [PaymentController::class, 'store']);
    Route::delete('/payments/{payment}', [PaymentController::class, 'destroy']);

    Route::middleware('can:viewAny,'.User::class)->group(function () {
        Route::get('/users/export', [UserController::class, 'export']);
        Route::get('/users/groups', [UserController::class, 'groups']);
        Route::apiResource('users', UserController::class);
    });
    // POST, because PHP reads uploaded files only there.
    Route::post('/settings', [SettingController::class, 'update'])->middleware('can:update,'.Setting::class);
    Route::get('/membership', MembershipController::class)->middleware('can:view-own-membership');

    Route::middleware('can:view-reports')->group(function () {
        Route::get('/follow-up', FollowUpController::class);
        Route::get('/dashboard', [ReportController::class, 'dashboard']);
        Route::get('/reports/daily', [ReportController::class, 'daily']);
    });
});
