<?php

namespace App\Support;

use App\Http\Requests\ListRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

/** The groups of a long list, counted by the database because the app only holds one page. */
final class Groups
{
    /** Groups the days in a column by month, such as "2026-12". */
    public static function month(string $column): string
    {
        return "DATE_FORMAT($column, '%Y-%m')";
    }

    /**
     * One level of groups with their sizes, and the totals of each currency.
     *
     * @param  Builder  $query  the whole list, already searched, filtered and narrowed
     * @param  array<string, array{string, string}>  $sums  SQL for the currency and the amount, by name
     */
    public static function answer(Builder $query, ListRequest $request, array $sums = []): JsonResponse
    {
        [$expression, $direction] = $request->groupBy();
        $query->reorder()->select([])->selectRaw("$expression AS value, COUNT(*) AS size");
        foreach ($sums as $name => [$currency, $amount]) {
            foreach (Money::CURRENCIES as $code) {
                $query->selectRaw("SUM(CASE WHEN $currency = '$code' THEN $amount ELSE 0 END) AS {$name}_$code");
            }
        }
        $query->groupBy('value');
        // Sorted by an amount: the groups follow their totals.
        $sorted = ltrim($request->validated('sort') ?? '', '-');
        if (isset($sums['amount']) && in_array($sorted, Money::CURRENCIES, true)) {
            $query->orderBy("amount_$sorted", $request->sort()[1]);
        }
        $groups = $query->orderByRaw('value IS NULL')->orderBy('value', $direction)->toBase()->get();

        return response()->json(['data' => $groups->map(fn (object $group) => [
            'value' => $group->value,
            'count' => (int) $group->size,
            'totals' => (object) array_map(
                fn (string $name) => array_combine(Money::CURRENCIES, array_map(
                    fn (string $code) => (float) $group->{"{$name}_$code"},
                    Money::CURRENCIES,
                )),
                array_combine(array_keys($sums), array_keys($sums)),
            ),
        ])]);
    }
}
