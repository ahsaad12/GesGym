<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FollowUpController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\MembershipController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\EnsureAccountIsReady;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/logout', [AuthController::class, 'logout']);

Route::middleware(['auth:sanctum', EnsureAccountIsReady::class])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::put('/user/password', [AuthController::class, 'changePassword']);

    Route::get('/members/export', [MemberController::class, 'export']);
    Route::apiResource('members', MemberController::class);
    Route::apiResource('plans', PlanController::class)->except('show');

    Route::post('/members/{member}/subscriptions', [SubscriptionController::class, 'store']);
    Route::delete('/subscriptions/{subscription}', [SubscriptionController::class, 'destroy']);

    // A package is a subscription with private classes. AppServiceProvider finds it.
    Route::get('/coaches', [PackageController::class, 'coaches']);
    Route::get('/packages', [PackageController::class, 'index']);
    Route::get('/packages/{package}', [PackageController::class, 'show']);
    Route::put('/packages/{package}/coach', [PackageController::class, 'changeCoach']);
    Route::post('/packages/{package}/classes', [PackageController::class, 'storeClass']);
    Route::delete('/private-classes/{privateClass}', [PackageController::class, 'destroyClass']);

    Route::get('/payments/export', [PaymentController::class, 'export']);
    Route::get('/payments', [PaymentController::class, 'index']);
    Route::post('/subscriptions/{subscription}/payments', [PaymentController::class, 'store']);
    Route::delete('/payments/{payment}', [PaymentController::class, 'destroy']);

    Route::apiResource('users', UserController::class)->middleware('can:viewAny,'.User::class);
    Route::get('/membership', MembershipController::class)->middleware('can:view-own-membership');

    Route::middleware('can:view-reports')->group(function () {
        Route::get('/follow-up', FollowUpController::class);
        Route::get('/dashboard', [ReportController::class, 'dashboard']);
        Route::get('/reports/daily', [ReportController::class, 'daily']);
    });
});
