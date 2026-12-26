<?php

namespace App\Policies;

use App\Models\Subscription;
use App\Models\User;

class SubscriptionPolicy extends AdminPolicy
{
    /** The list of packages, which holds only their own for a coach. */
    public function viewPackages(User $user): bool
    {
        return $user->isStaff();
    }

    /** Opens a package of private classes and records them: admins, and the coach who gives them. */
    public function teach(User $user, Subscription $package): bool
    {
        return $user->isAdmin() || ($user->isStaff() && $package->coach_id === $user->id);
    }
}
