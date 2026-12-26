import { Dir } from '@angular/cdk/bidi';
import { NgTemplateOutlet } from '@angular/common';
import {
  CdkDrag,
  CdkDragPlaceholder,
  CdkDragPreview,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  WritableSignal,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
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

import { isolate } from '../../core/bidi';
import { I18nService } from '../../core/i18n/i18n.service';
import { downloadCsv, tableToCsv } from './data-table-csv';
import { DataTableColumnMeta, DataTableFeatures, features } from './data-table-features';
import { GroupBarComponent } from './group-bar.component';
import { TablePaginatorIntl } from './table-paginator-intl';

/** Pass this only when the API does the paging, sorting and searching. */
export interface ServerControl {
  rowCount: number;
  pagination: WritableSignal<PaginationState>;
  sorting: WritableSignal<SortingState>;
  search: WritableSignal<string>;
}

interface LabelledColumn {
  id: string;
  columnDef: { header?: unknown; meta?: DataTableColumnMeta };
}

// A new [] on each run would make the table compute everything again.
const EMPTY: never[] = [];

/**
 * The table shared by all pages: search, sorting, filters, groups, pages, cards and
 * CSV export. A page only describes its columns.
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
  hostDirectives: [CdkDropListGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  readonly enableGrouping = input(false);
  readonly enableCards = input(false);
  /** Ids of the columns that get a filter menu. */
  readonly filterColumns = input<string[]>([]);
  readonly server = input<ServerControl>();
  /** Without ".csv". No export button when missing. */
  readonly exportFileName = input<string>();

  readonly direction = computed(() => (this.i18n.language() === 'ar' ? 'rtl' : 'ltr'));
  readonly never = () => false;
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
      // Keep opened groups open while searching, and keep a group's rows on its page.
      autoResetExpanded: false,
      paginateExpandedRows: false,
      // Show totals only for columns that set aggregationFn.
      defaultColumn: { aggregationFn: undefined, filterFn: 'equalsText' as const },
      ...(server && {
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        rowCount: server.rowCount,
        state: {
          pagination: server.pagination(),
          sorting: server.sorting(),
          globalFilter: server.search(),
        },
        onPaginationChange: (next: Updater<PaginationState>) => apply(server.pagination, next),
        onSortingChange: (next: Updater<SortingState>) => {
          apply(server.sorting, next);
          server.pagination.update((page) => ({ ...page, pageIndex: 0 }));
        },
        onGlobalFilterChange: (next: Updater<string>) => {
          apply(server.search, next);
          server.pagination.update((page) => ({ ...page, pageIndex: 0 }));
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

  // The browser holds one page of a server-side table, so it cannot group or list filter values.
  readonly canGroup = computed(() => this.enableGrouping() && !this.server());
  readonly groupColumns = computed(() => {
    this.columns();
    return this.table
      .getAllLeafColumns()
      .filter((column) => column.getCanGroup())
      .map((column) => ({ id: column.id, label: this.columnLabel(column) }));
  });
  readonly filters = computed(() =>
    (this.server() ? EMPTY : this.filterColumns()).flatMap((id) => {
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
    }),
  );
  readonly sortColumns = computed(() => {
    this.columns();
    return this.table
      .getVisibleLeafColumns()
      .filter((column) => column.getCanSort())
      .map((column) => ({ id: column.id, label: this.columnLabel(column) }));
  });

  setFilter(id: string, value: string): void {
    this.table.getColumn(id)?.setFilterValue(value || undefined);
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

  /** Group cards show only totals. Other cards skip empty values and grouped columns. */
  cardCells(row: Row<DataTableFeatures, TData>): Cell<DataTableFeatures, TData>[] {
    return row.getVisibleCells().filter((cell) => {
      if (row.getIsGrouped()) return cell.getIsAggregated();
      return !cell.getIsPlaceholder() && (!cell.column.accessorFn || cell.getValue() != null);
    });
  }

  groupLabel(row: Row<DataTableFeatures, TData>): string {
    const id = row.groupingColumnId ?? '';
    const label = this.groupColumns().find((column) => column.id === id)?.label;
    const text = this.valueText(id, row.groupingValue) || this.i18n.texts().table.empty;
    const count = row.getLeafRows().filter((leaf) => !leaf.getIsGrouped()).length;
    return `${label}: ${isolate(text)} (${count})`;
  }

  /** A group's title spans every column before its first total. */
  titleSpan(row: Row<DataTableFeatures, TData>): number {
    const cells = row.getVisibleCells();
    const firstTotal = cells.findIndex((cell) => cell.getIsAggregated());
    return firstTotal === -1 ? cells.length : Math.max(firstTotal, 1);
  }

  ariaSort(sorted: false | 'asc' | 'desc'): string | null {
    if (!sorted) return null;
    return sorted === 'asc' ? 'ascending' : 'descending';
  }

  /** The words shown for a value in filters, groups and the search. */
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
