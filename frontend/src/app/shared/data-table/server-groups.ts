import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

import { Data, Page, Params } from '../api/api.types';
import { Balance } from '../utils/money';
import { TableState } from './table-state';

/** One group as the API counts it, on all pages. */
export interface ServerGroup {
  /** Null for the records without a value. */
  value: string | null;
  count: number;
  /** Per kind of amount, such as "price". Currencies are never mixed. */
  totals: Record<string, Balance>;
}

export interface GroupSource<T> {
  groups(params: Params): Observable<Data<ServerGroup[]>>;
  list(params: Params): Observable<Page<T>>;
}

type Path = (string | null)[];

/** What a line of a grouped table shows. */
export type GroupedLine<T> = { id: string; path: Path } & (
  | { kind: 'group'; column: string; group: ServerGroup; open: boolean }
  | { kind: 'record'; record: T }
  | { kind: 'more'; left: number }
  | { kind: 'loading' }
  | { kind: 'error'; error: unknown }
);

/** What is inside one group, or the outermost groups. */
interface Content<T> {
  column?: string;
  groups?: ServerGroup[];
  records: T[];
  total: number;
  loading: boolean;
  error: unknown;
}

const RECORDS_AT_ONCE = 20;
const idOf = (path: Path) => JSON.stringify(path);
const ROOT = idOf([]);
const WAITING = { records: [], total: 0, loading: true, error: null };

/**
 * The groups of a list whose pages come from the API. The API counts and totals them, and a
 * group loads its content when it is opened.
 */
export class ServerGroups<T> {
  private readonly contents = signal<ReadonlyMap<string, Content<T>>>(new Map());
  private readonly opened = signal<ReadonlySet<string>>(new Set());
  private readonly version = signal(0);
  private grouping: string[] = [];
  private requests = new Subscription();

  readonly isLoading = computed(() => this.contents().get(ROOT)?.loading ?? true);
  readonly error = computed(() => this.contents().get(ROOT)?.error);
  readonly lines = computed(() => this.linesIn([]));
  readonly records = computed(() =>
    this.lines().flatMap((line) => (line.kind === 'record' ? [line.record] : [])),
  );

  /** `criteria` are the search, the filters and the order, and what else the list needs. */
  constructor(
    private readonly state: TableState,
    private readonly source: GroupSource<T>,
    private readonly criteria: () => Params = state.criteria,
  ) {
    effect(() => {
      const grouping = this.state.grouping();
      this.criteria();
      this.version();
      untracked(() => this.start(grouping));
    });
    inject(DestroyRef).onDestroy(() => this.requests.unsubscribe());
  }

  toggle(path: Path): void {
    const id = idOf(path);
    const opened = new Set(this.opened());
    if (!opened.delete(id)) {
      opened.add(id);
      const content = this.contents().get(id);
      if (!content || content.error) this.load(path);
    }
    this.opened.set(opened);
  }

  loadMore(path: Path): void {
    const content = this.contents().get(idOf(path));
    if (content && !content.loading) this.load(path, content.records);
  }

  reload(): void {
    this.version.update((count) => count + 1);
  }

  /** Counts again. Open groups stay open while the search, filters or order change. */
  private start(grouping: string[]): void {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    const before = grouping === this.grouping ? this.contents().get(ROOT) : undefined;
    if (grouping !== this.grouping) this.opened.set(new Set());
    this.grouping = grouping;
    this.contents.set(new Map(before && [[ROOT, before]]));
    if (grouping.length) this.load([]);
  }

  private load(path: Path, before: T[] = []): void {
    const column = this.grouping[path.length] as string | undefined;
    const params: Params = { ...this.criteria() };
    path.forEach((value, depth) => (params[`within[${this.grouping[depth]}]`] = value ?? ''));
    const failed = (error: unknown) => this.update(path, { loading: false, error });

    this.update(path, { loading: true, error: null });
    this.requests.add(
      column === undefined
        ? this.source
            .list({
              ...params,
              page: Math.floor(before.length / RECORDS_AT_ONCE) + 1,
              per_page: RECORDS_AT_ONCE,
            })
            .subscribe({
              next: ({ data, meta }) =>
                this.update(path, {
                  records: [...before, ...data],
                  total: meta.total,
                  loading: false,
                }),
              error: failed,
            })
        : this.source.groups({ ...params, group_by: column }).subscribe({
            next: ({ data }) => {
              this.update(path, { column, groups: data, loading: false });
              for (const { value } of data) {
                const inside = [...path, value];
                const id = idOf(inside);
                if (this.opened().has(id) && !this.contents().has(id)) this.load(inside);
              }
            },
            error: failed,
          }),
    );
  }

  private update(path: Path, change: Partial<Content<T>>): void {
    const id = idOf(path);
    this.contents.update((contents) =>
      new Map(contents).set(id, { ...(contents.get(id) ?? WAITING), ...change }),
    );
  }

  private linesIn(path: Path): GroupedLine<T>[] {
    const id = idOf(path);
    const content = this.contents().get(id) ?? WAITING;
    const { column, groups, records, total, loading, error } = content as Content<T>;
    const lines: GroupedLine<T>[] = [];
    for (const group of groups ?? []) {
      const inside = [...path, group.value];
      const groupId = idOf(inside);
      const open = this.opened().has(groupId);
      lines.push({ id: groupId, path: inside, kind: 'group', column: column!, group, open });
      if (open) lines.push(...this.linesIn(inside));
    }
    records.forEach((record, index) =>
      lines.push({ id: `${id} ${index}`, path, kind: 'record', record }),
    );
    // The table itself says when the outermost groups are loading.
    if (!path.length) return lines;
    if (error) lines.push({ id: `${id} end`, path, kind: 'error', error });
    else if (loading) lines.push({ id: `${id} end`, path, kind: 'loading' });
    else if (total > records.length)
      lines.push({ id: `${id} end`, path, kind: 'more', left: total - records.length });
    return lines;
  }
}
