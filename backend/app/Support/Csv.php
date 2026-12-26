<?php

namespace App\Support;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class Csv
{
    /**
     * Sends every row of a query, a part at a time, so long lists do not fill the memory.
     *
     * @param  list<string>  $header
     * @param  Closure(Model): list<string|int|float|null>  $toRow
     */
    public static function download(string $fileName, array $header, Builder $query, Closure $toRow): StreamedResponse
    {
        return response()->streamDownload(function () use ($header, $query, $toRow) {
            $output = fopen('php://output', 'w');
            // The mark at the start makes Excel read Arabic correctly.
            fwrite($output, "\u{FEFF}");
            fputcsv($output, $header, escape: '', eol: "\r\n");
            foreach ($query->lazy() as $model) {
                fputcsv($output, array_map(self::safe(...), $toRow($model)), escape: '', eol: "\r\n");
            }
            fclose($output);
        }, "$fileName.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** Stops spreadsheets from running text that a user typed as a formula. */
    private static function safe(string|int|float|null $value): string|int|float|null
    {
        return is_string($value) && preg_match('/^[=+\-@\t\r]/', $value) ? "'$value" : $value;
    }
}
