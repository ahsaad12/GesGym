<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Normalizer;

/** Finds part of a text. "احمد" also finds "أحمد", and "jose" finds "José". */
final class TextSearch
{
    /** Letters with a hamza or madda. MySQL ignores Latin accents, but not these. */
    private const FOLDED = ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ؤ' => 'و', 'ئ' => 'ي'];

    /** Short vowels and similar marks above or below Arabic letters. */
    private const MARKS = '[\x{064B}-\x{065F}\x{0670}]';

    /**
     * @param  list<string>  $columns  names from the code, never from a request
     */
    public static function apply(Builder $query, array $columns, ?string $text): void
    {
        if ($text === null) {
            return;
        }
        $text = strtr(Normalizer::normalize($text) ?: $text, self::FOLDED);
        $text = preg_replace('/'.self::MARKS.'/u', '', $text);
        $pattern = '%'.addcslashes($text, '%_\\').'%';

        $query->where(function (Builder $query) use ($columns, $pattern) {
            foreach ($columns as $column) {
                $folded = "REGEXP_REPLACE($column, ?, '')";
                $bindings = [self::MARKS];
                foreach (self::FOLDED as $letter => $plain) {
                    $folded = "REPLACE($folded, ?, ?)";
                    array_push($bindings, $letter, $plain);
                }
                $query->orWhereRaw("$folded LIKE ?", [...$bindings, $pattern]);
            }
        });
    }
}
