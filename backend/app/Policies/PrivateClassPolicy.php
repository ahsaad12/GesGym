<?php

namespace App\Policies;

/** Coaches record classes (see SubscriptionPolicy), but only admins take one back. */
class PrivateClassPolicy extends AdminPolicy {}
