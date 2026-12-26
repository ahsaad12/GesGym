<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\PlanFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    /** @use HasFactory<PlanFactory> */
    use HasFactory;

    protected $fillable = ['name', 'price', 'currency', 'duration_count', 'duration_unit', 'class_count', 'is_active'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'duration_count' => 'integer', 'class_count' => 'integer', 'is_active' => 'boolean'];
    }

    /** @return HasMany<Subscription, $this> */
    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    /** The last day of a subscription. One month from January 31 ends in February, not in March. */
    public function lastDay(string $firstDay): string
    {
        $start = CarbonImmutable::parse($firstDay);
        $end = $this->duration_unit === 'month'
            ? $start->addMonthsNoOverflow($this->duration_count)
            : $start->addDays($this->duration_count);

        return $end->subDay()->toDateString();
    }
}
