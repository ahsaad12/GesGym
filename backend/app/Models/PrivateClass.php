<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One class that a coach gave, taken off a package. */
class PrivateClass extends Model
{
    protected $fillable = ['held_on', 'recorded_by'];

    protected function casts(): array
    {
        return ['held_on' => 'date:Y-m-d'];
    }

    /** @return BelongsTo<Subscription, $this> */
    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    /** @return BelongsTo<User, $this> */
    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
