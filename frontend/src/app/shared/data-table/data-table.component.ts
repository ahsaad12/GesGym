import { Dir } from '@angular/cdk/bidi';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, WritableSignal, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatPaginator, MatPaginatorIntl, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import {
  Cell,
  ColumnDef,
  FlexRender,
  PaginationState,
  Row,
  RowData,
  SortingState,
  Updater,
  injectTable,
} from '@tanstack/angular-table';
import { map } from 'rxjs';

import { I18nService } from '@core/i18n/i18n.service';
import { downloadCsv, tableToCsv } from './data-table-csv';
import { DataTableColumnMeta, DataTableFeatures, features } from './data-table-features';
import { TablePaginatorIntl } from './table-paginator-intl';
import { TableState } from './table-state';

/** Pass this only when the API does the paging, sorting and searching. */
export interface ServerControl {
  state: TableState;
  /** Matches on all pages. */
  rowCount: number;
  /** The browser holds one page, so it does not know every value to choose from. */
  filters?: { id: string; label: string; options: FilterOption[] }[];
  /** Downloads all matches as CSV. */
  exportUrl?: string;
}

interface FilterOption {
  value: string;
  text: string;
}

interface LabelledColumn {
  id: string;
  columnDef: { header?: unknown; meta?: DataTableColumnMeta };
}

// A new [] on each run would make the table compute everything again.
const EMPTY: never[] = [];

/**
 * The table shared by all pages: search, sorting, filters, pages, cards and CSV
 * export. A page only describes its columns.
 */
@Component({
  selector: 'app-data-table',
  imports: [
    Dir,
    FlexRender,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatPaginator,
    MatProgressBar,
    MatSelect,
    MatSlider,
    MatSliderThumb,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: TablePaginatorIntl }],
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
})
export class DataTableComponent<TData extends RowData> {
  readonly i18n = inject(I18nService);

  readonly label = input.required<string>();
  // Every column has its own type of value.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly columns = input.required<ColumnDef<DataTableFeatures, TData, any>[]>();
  readonly data = input.required<TData[] | undefined>();
  readonly getRowId = input.required<(row: TData) => string>();
  readonly isLoading = input(false);
  readonly error = input<string | null>(null);
  readonly enableCards = input(false);
  /** Ids of the columns that get a filter menu. */
  readonly filterColumns = input<string[]>([]);
  readonly server = input<ServerControl>();
  /** Without ".csv". No export button when missing. */
  readonly exportFileName = input<string>();

  readonly direction = computed(() => (this.i18n.language() === 'ar' ? 'rtl' : 'ltr'));
  readonly pageSizes = [10, 20, 50];

  readonly table = injectTable(() => {
    const server = this.server();
    return {
      features,
      columns: this.columns(),
      data: this.data() ?? EMPTY,
      getRowId: this.getRowId(),
      globalFilterFn: (row: Row<DataTableFeatures, TData>, columnId: string, search: string) =>
        searchable(this.valueText(columnId, row.getValue(columnId))).includes(
          searchable(search.trim()),
        ),
      // By default a column is skipped when the first row has no value in it.
      getColumnCanGlobalFilter: () => true,
      defaultColumn: { filterFn: 'equalsText' as const },
      ...(server && {
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        enableMultiSort: false,
        rowCount: server.rowCount,
        state: {
          pagination: server.state.pagination(),
          sorting: server.state.sorting(),
          globalFilter: server.state.search(),
        },
        onPaginationChange: (next: Updater<PaginationState>) =>
          apply(server.state.pagination, next),
        onSortingChange: (next: Updater<SortingState>) => {
          apply(server.state.sorting, next);
          server.state.firstPage();
        },
        onGlobalFilterChange: (next: Updater<string>) => {
          apply(server.state.search, next);
          server.state.firstPage();
        },
      }),
    };
  });

  readonly rows = computed(() => this.table.getRowModel().rows);
  readonly pagination = computed(() => this.table.atoms.pagination.get());
  readonly search = computed(() => this.table.atoms.globalFilter.get() ?? '');
  readonly sort = computed(() => this.table.atoms.sorting.get().at(0));
  readonly message = computed(() => {
    const t = this.i18n.texts().table;
    return this.error() ?? (this.isLoading() ? t.loading : t.noMatches);
  });
  /** The totals of all rows that match the search and filters. */
  readonly footers = computed(() =>
    this.columns().some((column) => column.footer)
      ? (this.table.getFooterGroups()[0]?.headers ?? [])
      : [],
  );

  // Phones start with cards. Once the user presses the button, their choice wins.
  readonly isPhone = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 599.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  readonly cardWidth = signal(240);
  readonly cardsChoice = signal<boolean | null>(null);
  readonly showCards = computed(
    () => this.enableCards() && (this.cardsChoice() ?? this.isPhone()),
  );

  readonly filters = computed(() => {
    const server = this.server();
    if (server) {
      const selected = server.state.filters();
      return (server.filters ?? []).map((filter) => ({
        ...filter,
        selected: selected[filter.id] ?? '',
      }));
    }
    return this.filterColumns().flatMap((id) => {
      this.columns();
      const column = this.table.getColumn(id);
      if (!column) return [];
      const selected = String(column.getFilterValue() ?? '');
      // Keep the selected value listed, even if new data no longer contains it.
      const values = new Set([
        selected,
        ...this.table.getCoreRowModel().rows.map((row) => String(row.getValue(id) ?? '')),
      ]);
      values.delete('');
      const options = [...values]
        .map((value) => ({ value, text: this.valueText(id, value) }))
        .sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true }));
      return [{ id, label: this.columnLabel(column), selected, options }];
    });
  });
  readonly sortColumns = computed(() => {
    this.columns();
    return this.table
      .getVisibleLeafColumns()
      .filter((column) => column.getCanSort())
      .map((column) => ({ id: column.id, label: this.columnLabel(column) }));
  });

  setFilter(id: string, value: string): void {
    const server = this.server();
    if (server) server.state.setFilter(id, value);
    else this.table.getColumn(id)?.setFilterValue(value || undefined);
  }

  sortBy(id: string, desc = false): void {
    this.table.setSorting(id ? [{ id, desc }] : []);
  }

  changePage({ pageIndex, pageSize }: PageEvent): void {
    this.table.setPagination({ pageIndex, pageSize });
  }

  exportCsv(): void {
    downloadCsv(tableToCsv(this.table), this.exportFileName()!);
  }

  columnLabel(column: LabelledColumn): string {
    const { header } = column.columnDef;
    return typeof header === 'string' ? header : column.id;
  }

  /** Cards skip empty values. */
  cardCells(row: Row<DataTableFeatures, TData>): Cell<DataTableFeatures, TData>[] {
    return row
      .getVisibleCells()
      .filter((cell) => !cell.column.accessorFn || cell.getValue() != null);
  }

  ariaSort(sorted: false | 'asc' | 'desc'): string | null {
    if (!sorted) return null;
    return sorted === 'asc' ? 'ascending' : 'descending';
  }

  /** The words shown for a value in filters and the search. */
  private valueText(columnId: string, value: unknown): string {
    if (value == null || value === '') return '';
    const text = this.table.getColumn(columnId)?.columnDef.meta?.text;
    return text ? text(String(value)) : String(value);
  }
}

/** Ignores capitals, accents and hamza, so "احمد" also finds "أحمد". */
function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** The table sends either a value or an update function. */
function apply<T>(target: WritableSignal<T>, next: Updater<T>): void {
  if (typeof next === 'function') target.update(next as (old: T) => T);
  else target.set(next);
}
