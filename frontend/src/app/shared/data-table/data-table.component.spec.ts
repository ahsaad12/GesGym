import { ComponentFixture, TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { Currency } from '@shared/utils/money';
import { amountColumn, mixedAmountColumn } from './amount-column';
import { createDataTableColumnHelper } from './data-table-features';
import { DataTableComponent } from './data-table.component';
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

  it('never groups one page of a longer list', () => {
    const state = TestBed.runInInjectionContext(() => new TableState());
    fixture.componentRef.setInput('server', { state, rowCount: 40 });
    fixture.detectChanges();
    expect(page.querySelector('app-group-bar, .handle')).toBeNull();
  });
});
