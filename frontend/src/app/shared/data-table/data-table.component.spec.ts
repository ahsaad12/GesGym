import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { I18nService } from '@core/i18n/i18n.service';
import { Params } from '@shared/api/api.types';
import { Currency } from '@shared/utils/money';
import { amountColumn, mixedAmountColumn } from './amount-column';
import { createDataTableColumnHelper } from './data-table-features';
import { DataTableComponent } from './data-table.component';
import { ServerGroups } from './server-groups';
import { TableState } from './table-state';

interface Item {
  id: number;
  method: string;
  day: string;
  amount: number;
  currency: Currency;
}

const column = createDataTableColumnHelper<Item>();

describe('DataTableComponent groups', () => {
  let fixture: ComponentFixture<DataTableComponent<Item>>;
  let page: HTMLElement;

  const items: Item[] = [
    { id: 1, method: 'cash', day: '2026-01-05', amount: 10, currency: 'USD' },
    { id: 2, method: 'card', day: '2026-01-09', amount: 20.5, currency: 'USD' },
    { id: 3, method: 'cash', day: '2026-02-01', amount: 900000, currency: 'LBP' },
    { id: 4, method: 'cash', day: '2026-01-07', amount: 0.25, currency: 'USD' },
  ];
  const clean = (element: Element) =>
    element
      .textContent!.replace(/[\u2066-\u2069]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const lines = () =>
    [...page.querySelectorAll<HTMLElement>('tbody tr')].map((line) =>
      [...line.children].map(clean).filter(Boolean).join(' '),
    );
  const table = () => fixture.componentInstance;
  function group(...ids: string[]) {
    table().table.setGrouping(ids);
    fixture.detectChanges();
  }
  function open(line: number) {
    page.querySelectorAll<HTMLElement>('tbody tr')[line].querySelector('button')!.click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.inject(I18nService).language.set('en');
    fixture = TestBed.createComponent<DataTableComponent<Item>>(DataTableComponent);
    page = fixture.nativeElement;
    const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
    set('label', 'Items');
    set('data', items);
    set('getRowId', (item: Item) => String(item.id));
    set('enableCards', true);
    set('groupColumns', ['method', 'day']);
    set(
      'columns',
      column.columns([
        column.accessor('method', {
          header: 'Method',
          meta: { text: (value) => value.toUpperCase() },
        }),
        column.accessor('day', {
          header: 'Day',
          meta: { groupText: (month) => `month ${month}` },
          getGroupingValue: ({ day }) => day.slice(0, 7),
        }),
        amountColumn<Item>('USD', 'Amount', (item) =>
          item.currency === 'USD' ? item.amount : undefined,
        ),
        mixedAmountColumn<Item>('mixed', 'Mixed', (item) => item),
      ]),
    );
    fixture.detectChanges();
    table().cardsChoice.set(false);
    fixture.detectChanges();
  });

  it('shows the size and totals of each group, and opens one', () => {
    group('method');
    expect(lines()).toEqual([
      '▸ Method: CASH (3) Total 10.25 USD Total 10.25 USD + 900,000 LBP',
      '▸ Method: CARD (1) Total 20.50 USD Total 20.50 USD',
    ]);
    open(0);
    expect(lines().length).toBe(5);
    expect(lines()[1]).toContain('10.00 USD');
  });

  it('totals groups inside groups from the records', () => {
    group('method', 'day');
    open(0);
    expect(lines().slice(0, 3)).toEqual([
      '▾ Method: CASH (3) Total 10.25 USD Total 10.25 USD + 900,000 LBP',
      '▸ Day: month 2026-01 (2) Total 10.25 USD Total 10.25 USD',
      '▸ Day: month 2026-02 (1) Total 900,000 LBP',
    ]);
  });

  it('totals only what the search finds', () => {
    group('method');
    table().table.setGlobalFilter('card');
    fixture.detectChanges();
    expect(lines()).toEqual(['▸ Method: CARD (1) Total 20.50 USD Total 20.50 USD']);
  });

  it('shows groups between cards', () => {
    group('method');
    table().cardsChoice.set(true);
    fixture.detectChanges();
    expect([...page.querySelectorAll('.cards > li')].map(clean)[0]).toBe(
      '▸ Method: CASH (3) Amount (USD): 10.25 USDMixed: 10.25 USD + 900,000 LBP',
    );
  });

  it('orders and removes groups in the bar', () => {
    group('method', 'day');
    const remove = page.querySelector<HTMLElement>('app-group-bar .remove')!;
    expect(remove.getAttribute('aria-label')).toBe('Stop grouping by Method');
    remove.click();
    fixture.detectChanges();
    expect(table().grouping()).toEqual(['day']);
  });

  it('prints every record, without groups', () => {
    group('method');
    window.dispatchEvent(new Event('beforeprint'));
    expect(lines().length).toBe(4);
    window.dispatchEvent(new Event('afterprint'));
    expect(lines().length).toBe(2);
  });

  it('hides the tools of short lists', () => {
    fixture.componentRef.setInput('toolsFrom', 5);
    fixture.detectChanges();
    expect(page.querySelector('.tools, app-group-bar, .handle')).toBeNull();
  });

  it('offers no groups of one page of a longer list', () => {
    const state = TestBed.runInInjectionContext(() => new TableState());
    fixture.componentRef.setInput('server', { state, rowCount: 40 });
    fixture.detectChanges();
    expect(page.querySelector('app-group-bar, .handle')).toBeNull();
  });

  describe('from the API', () => {
    let state: TableState;
    let groups: ServerGroups<Item>;
    let asked: { kind: 'groups' | 'list'; params: Params; answer: Subject<never> }[];
    const ask = (kind: 'groups' | 'list') => (params: Params) => {
      const answer = new Subject<never>();
      asked.push({ kind, params, answer });
      return answer;
    };
    /** Answers the oldest request, and returns what it asked for. */
    function answer(value: unknown) {
      const request = asked.shift()!;
      request.answer.next(value as never);
      fixture.detectChanges();
      return request.params;
    }
    const cash = { value: 'cash', count: 25, totals: { amount: { USD: 99.5, LBP: 0 } } };
    const nobody = { value: null, count: 1, totals: { amount: { USD: 0, LBP: 5000 } } };
    const records = (from: number, count: number) =>
      Array.from({ length: count }, (_, index) => ({ ...items[0], id: from + index }));

    beforeEach(() => {
      asked = [];
      TestBed.runInInjectionContext(() => {
        state = new TableState();
        groups = new ServerGroups<Item>(state, { groups: ask('groups'), list: ask('list') });
      });
      fixture.componentRef.setInput('server', { state, rowCount: 26, groups });
      fixture.detectChanges();
    });

    function groupBy(...ids: string[]) {
      table().setGrouping(ids);
      fixture.detectChanges();
    }

    it('asks for groups only when the user groups', () => {
      expect(asked).toEqual([]);
      expect(page.querySelector('mat-paginator')).not.toBeNull();
      groupBy('method');
      expect(page.querySelector('mat-paginator')).toBeNull();
      expect(answer({ data: [cash, nobody] })).toEqual({ group_by: 'method' });
      expect(lines()).toEqual([
        '▸ Method: CASH (25) Total 99.50 USD',
        '▸ Method: None (1)',
      ]);
    });

    it('loads the records of an open group a part at a time', () => {
      groupBy('method');
      answer({ data: [cash, nobody] });
      open(0);
      expect(lines()[1]).toBe('Loading…');
      expect(answer({ data: records(1, 20), meta: { total: 25 } })).toEqual({
        'within[method]': 'cash',
        page: 1,
        per_page: 20,
      });
      expect(lines().length).toBe(23);
      expect(lines()[21]).toBe('Show more (5 left)');
      open(21);
      expect(answer({ data: records(21, 5), meta: { total: 25 } })['page']).toBe(2);
      expect(lines().length).toBe(27);
      // Closing and opening again needs no request.
      open(0);
      expect(lines().length).toBe(2);
      open(0);
      expect(lines().length).toBe(27);
      expect(asked).toEqual([]);
    });

    it('opens groups inside groups, also of records without a value', () => {
      groupBy('method', 'day');
      answer({ data: [nobody] });
      open(0);
      expect(answer({ data: [{ ...cash, value: '2026-01', count: 1 }] })).toEqual({
        group_by: 'day',
        'within[method]': '',
      });
      expect(lines()[1]).toBe('▸ Day: month 2026-01 (1) Total 99.50 USD');
      open(1);
      expect(asked[0].params['within[day]']).toBe('2026-01');
    });

    it('counts again after a filter and keeps groups open', () => {
      groupBy('method');
      answer({ data: [cash, nobody] });
      open(0);
      const slow = asked[0].answer;
      state.setFilter('plan_id', '3');
      fixture.detectChanges();
      // An answer for the earlier filter is ignored.
      expect(slow.observed).toBeFalse();
      asked.shift();
      expect(answer({ data: [{ ...cash, count: 1 }] })).toEqual({ plan_id: '3', group_by: 'method' });
      expect(answer({ data: records(1, 1), meta: { total: 1 } })['plan_id']).toBe('3');
      expect(lines().length).toBe(2);
    });

    it('says what went wrong, and tries again when the group is opened again', () => {
      groupBy('method');
      answer({ data: [cash] });
      open(0);
      asked.shift()!.answer.error(new Error());
      fixture.detectChanges();
      expect(lines()[1]).toBe(TestBed.inject(I18nService).error(new Error()));
      open(0);
      open(0);
      expect(asked.length).toBe(1);
      state.setFilter('x', '1');
      fixture.detectChanges();
      asked.at(-1)!.answer.error(new Error());
      fixture.detectChanges();
      expect(page.querySelector('.message[role=alert]')).not.toBeNull();
    });

    it('shows the pages again without groups', () => {
      groupBy('method');
      answer({ data: [cash] });
      groupBy();
      expect(lines().length).toBe(4);
      expect(asked).toEqual([]);
    });
  });
});
