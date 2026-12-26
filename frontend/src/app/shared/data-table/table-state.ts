import { computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { PaginationState, SortingState } from '@tanstack/angular-table';
import { debounceTime } from 'rxjs';

import { Params } from '../api/api.types';

/** Long enough to type a few letters before the API is asked. */
const SEARCH_DELAY_MS = 300;

/**
 * What the user chose in a table whose pages come from the API. A store creates one, sends
 * its `params`, and gives it to the table.
 */
export class TableState {
  readonly pagination = signal<PaginationState>({ pageIndex: 0, pageSize: 10 });
  readonly sorting = signal<SortingState>([]);
  /** What is in the search box right now. */
  readonly search = signal('');
  readonly filters = signal<Record<string, string>>({});

  /** Ids of the columns that the rows are grouped by, the outermost first. */
  readonly grouping = signal<string[]>([]);

  private readonly typed = toSignal(
    toObservable(this.search).pipe(debounceTime(SEARCH_DELAY_MS)),
    { initialValue: '' },
  );

  /** Whether some rows are left out by the search or a filter. */
  readonly isNarrowed = computed(
    () => this.typed().trim() !== '' || Object.keys(this.filters()).length > 0,
  );

  /** The search, filters and order, which a CSV export needs as well. */
  readonly criteria = computed<Params>(() => {
    const search = this.typed().trim();
    const sort = this.sorting().at(0);
    return {
      ...this.filters(),
      ...(search && { search }),
      ...(sort && { sort: (sort.desc ? '-' : '') + sort.id }),
    };
  });

  readonly params = computed<Params>(() => ({
    ...this.criteria(),
    page: this.pagination().pageIndex + 1,
    per_page: this.pagination().pageSize,
  }));

  /** An empty value removes the filter. */
  setFilter(id: string, value: string): void {
    this.filters.update(({ [id]: _, ...others }) => (value ? { ...others, [id]: value } : others));
    this.firstPage();
  }

  firstPage(): void {
    // The same object when nothing changes, so nothing is loaded twice.
    this.pagination.update((page) => (page.pageIndex ? { ...page, pageIndex: 0 } : page));
  }
}
