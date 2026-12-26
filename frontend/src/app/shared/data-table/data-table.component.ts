import { Dir } from '@angular/cdk/bidi';
import {
  CdkDrag,
  CdkDragPlaceholder,
  CdkDragPreview,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, WritableSignal, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatPaginator, MatPaginatorIntl, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import {
  Cell,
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
import { isolate } from '@shared/utils/bidi';
import { downloadCsv, tableToCsv } from './data-table-csv';
import {
  DataTableColumn,
  DataTableColumnMeta,
  DataTableFeatures,
  features,
} from './data-table-features';
import { GroupBarComponent } from './group-bar.component';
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
 * The table shared by all pages: search, sorting, filters, groups, pages, cards and CSV
 * export. A page only describes its columns.
 */
@Component({
  selector: 'app-data-table',
  imports: [
    CdkDrag,
    CdkDragPlaceholder,
    CdkDragPreview,
    CdkDropList,
    Dir,
    FlexRender,
    GroupBarComponent,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatPaginator,
    MatProgressBar,
    MatSelect,
    MatSlider,
    MatSliderThumb,
    NgTemplateOutlet,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: TablePaginatorIntl }],
  // Headers of one table cannot be dropped on another.
  hostDirectives: [CdkDropListGroup],
  host: {
    '(window:beforeprint)': 'setPrinting(true)',
    '(window:afterprint)': 'setPrinting(false)',
  },
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
})
export class DataTableComponent<TData extends RowData> {
  readonly i18n = inject(I18nService);
  private readonly app = inject(ApplicationRef);

  readonly label = input.required<string>();
  readonly columns = input.required<DataTableColumn<TData>[]>();
  readonly data = input.required<TData[] | undefined>();
  readonly getRowId = input.required<(row: TData) => string>();
  readonly isLoading = input(false);
  readonly error = input<string | null>(null);
  readonly enableCards = input(false);
  /** Ids of the columns that get a filter menu. */
  readonly filterColumns = input<string[]>([]);
  /**
   * Ids of the columns that rows can be grouped by. Not for a table with a `server`: the
   * browser holds one page of it, so the groups and their totals would be incomplete.
   */
  readonly groupColumns = input<string[]>([]);
  /** Short lists need no search, filters and groups. They appear from this many rows. */
  readonly toolsFrom = input(0);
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
      // Only columns that choose a calculation show a total.
      defaultColumn: { filterFn: 'equalsText' as const, aggregationFn: undefined },
      groupedColumnMode: false as const,
      // Searching keeps groups open, and an open group stays whole on its page.
      autoResetExpanded: false,
      paginateExpandedRows: false,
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

  /** Paper gets every record, without pages, groups and tools. */
  readonly printing = signal(false);
  readonly rows = computed(() =>
    this.printing()
      ? this.table.getSortedRowModel().flatRows.filter((row) => !row.getIsGrouped())
      : this.table.getRowModel().rows,
  );
  readonly showTools = computed(() => (this.data()?.length ?? 0) >= this.toolsFrom());
  readonly grouping = computed(() => this.table.atoms.grouping.get());
  readonly groupChoices = computed(() => {
    if (this.server() || !this.showTools()) return [];
    this.columns();
    return this.groupColumns().flatMap((id) => {
      const column = this.table.getColumn(id);
      return column ? [{ id, label: this.columnLabel(column) }] : [];
    });
  });
  readonly never = () => false;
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
    () => this.enableCards() && !this.printing() && (this.cardsChoice() ?? this.isPhone()),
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

  canGroup(id: string): boolean {
    return this.groupChoices().some((choice) => choice.id === id);
  }

  /** Such as "Method: Cash (3)". */
  groupLabel(row: Row<DataTableFeatures, TData>): string {
    const id = row.groupingColumnId!;
    const column = this.table.getColumn(id)!;
    const value = row.groupingValue;
    const text =
      value == null || value === ''
        ? this.i18n.texts().table.noValue
        : (column.columnDef.meta?.groupText?.(String(value)) ?? this.valueText(id, value));
    const count = row.getLeafRows().filter((leaf) => !leaf.getIsGrouped()).length;
    return `${this.columnLabel(column)}: ${isolate(text)} (${count})`;
  }

  /** The title of a group takes the room of all columns before its first total. */
  titleSpan(row: Row<DataTableFeatures, TData>): number {
    const cells = row.getVisibleCells();
    const firstTotal = cells.findIndex((cell) => this.hasTotal(cell));
    return firstTotal === -1 ? cells.length : Math.max(firstTotal, 1);
  }

  hasTotal(cell: Cell<DataTableFeatures, TData>): boolean {
    return !!cell.column.columnDef.aggregationFn && cell.getIsAggregated();
  }

  setPrinting(printing: boolean): void {
    this.printing.set(printing);
    // The browser prints right after this event.
    this.app.tick();
  }

  /** Cards skip empty values. */
  cardCells(row: Row<DataTableFeatures, TData>): Cell<DataTableFeatures, TData>[] {
    return row
      .getVisibleCells()
      .filter((cell) =>
        row.getIsGrouped()
          ? this.hasTotal(cell)
          : !cell.column.accessorFn || cell.getValue() != null,
      );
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
