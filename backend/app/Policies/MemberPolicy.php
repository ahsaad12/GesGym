<?php

namespace App\Policies;

use App\Models\User;

/** Coaches may look. MemberController leaves out what they should not see. */
class MemberPolicy extends AdminPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isStaff();
    }

    public function view(User $user): bool
    {
        return $user->isStaff();
    }

    /** Notes, birth date and everything about money. */
    public function viewPrivate(User $user): bool
    {
        return $user->isAdmin();
    }

    public function export(User $user): bool
    {
        return $user->isAdmin();
    }
}
