<?php

namespace App\Providers;

use App\Models\Subscription;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Finds queries inside loops and misspelled attributes while developing.
        Model::shouldBeStrict(! $this->app->isProduction());

        // The dashboard, the daily report and the follow-up lists have no model of their own.
        Gate::define('view-reports', fn (User $user) => $user->isAdmin());
        Route::bind('package', fn (string $id) => Subscription::packages()->findOrFail($id));
        Gate::define('view-own-membership', fn (User $user) => $user->role === User::CLIENT && $user->member_id !== null);
    }
}
