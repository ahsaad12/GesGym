<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** What every long list accepts: a search, an order and a page. */
abstract class ListRequest extends FormRequest
{
    /** @return array<string, string> the columns behind each name in `sort` */
    abstract protected function sortColumns(): array;

    public function rules(): array
    {
        $names = array_keys($this->sortColumns());

        return [
            'search' => ['nullable', 'string', 'max:100'],
            // "name" is ascending and "-name" is descending.
            'sort' => ['nullable', 'string', Rule::in([...$names, ...array_map(fn ($name) => "-$name", $names)])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function search(): ?string
    {
        return $this->validated('search');
    }

    public function perPage(): int
    {
        return (int) ($this->validated('per_page') ?? 10);
    }

    /** @return array{string, 'asc'|'desc'}|null */
    public function sort(): ?array
    {
        $sort = $this->validated('sort');

        return $sort === null
            ? null
            : [$this->sortColumns()[ltrim($sort, '-')], Str::startsWith($sort, '-') ? 'desc' : 'asc'];
    }
}
