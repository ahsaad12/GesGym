<?php

namespace App\Http\Requests;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** What every long list accepts: a search, an order, a page and groups. */
abstract class ListRequest extends FormRequest
{
    /** @return array<string, string> the columns behind each name in `sort` */
    abstract protected function sortColumns(): array;

    /** @return array<string, string> the SQL behind each name in `group_by` and `within` */
    abstract protected function groupColumns(): array;

    public function rules(): array
    {
        $groups = array_keys($this->groupColumns());
        $names = array_keys($this->sortColumns());

        return [
            'search' => ['nullable', 'string', 'max:100'],
            // "name" is ascending and "-name" is descending.
            'sort' => ['nullable', 'string', Rule::in([...$names, ...array_map(fn ($name) => "-$name", $names)])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'group_by' => [Rule::requiredIf($this->is('api/*/groups')), 'string', Rule::in($groups)],
            // The group whose content is asked for, such as within[method]=cash. Empty means no value.
            'within' => ['array:'.implode(',', $groups)],
            'within.*' => ['nullable', 'string', 'max:1000'],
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

    /** Leaves only what is in the group of `within`. */
    public function narrow(Builder $query): void
    {
        foreach ($this->validated('within') ?? [] as $name => $value) {
            // Unlike "=", this also finds a missing value.
            $query->whereRaw($this->groupColumns()[$name].' <=> ?', [$value]);
        }
    }

    /** @return array{string, 'asc'|'desc'} the SQL to group by, and the order of the groups */
    public function groupBy(): array
    {
        $name = $this->validated('group_by');
        $expression = $this->groupColumns()[$name];

        return [$expression, match ($this->validated('sort')) {
            $name => 'asc',
            "-$name" => 'desc',
            // The newest month comes first.
            default => str_starts_with($expression, 'DATE_FORMAT') ? 'desc' : 'asc',
        }];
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
