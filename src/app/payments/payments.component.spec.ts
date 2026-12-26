import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';
import { Payment } from '../core/models/payment';
import { tableToCsv } from '../shared/data-table/data-table-csv';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { PaymentsComponent } from './payments.component';

describe('PaymentsComponent', () => {
  let fixture: ComponentFixture<PaymentsComponent>;
  let page: HTMLElement;

  const payment = {
    member_id: 7,
    member_phone: '03 123 456',
    starts_on: '2026-12-01',
    ends_on: '2026-12-31',
    paid_on: '2026-12-26',
    exchange_rate: null,
    subscription_due: 0,
  };
  const paid = (id: number, member: string, plan: string, method: string, amount: number, currency: string, by: string | null) => ({
    ...payment,
    id,
    member_name: member,
    plan_name: plan,
    method,
    amount,
    currency,
    paid_amount: amount,
    paid_currency: currency,
    recorded_by: by,
  });
  const items = [
    paid(4, 'سارة', 'Monthly', 'cash', 900000, 'LBP', null),
    paid(3, 'Omar', 'Monthly', 'card', 10.1, 'USD', 'Admin'),
    paid(2, '=SUM(1), "x"', 'VIP', 'cash', 20.2, 'USD', 'Admin'),
    paid(1, 'Lina', 'Monthly', 'cash', 100000, 'LBP', 'Admin'),
  ];

  const table = () =>
    fixture.debugElement.query(By.directive(DataTableComponent))
      .componentInstance as DataTableComponent<Payment>;
  const texts = (selector: string) =>
    [...page.querySelectorAll(selector)].map((element) =>
      element.textContent!.replace(/[\u2066-\u2069]/g, '').replace(/[ \n]+/g, ' ').trim(),
    );

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    fixture = TestBed.createComponent(PaymentsComponent);
    page = fixture.nativeElement;
    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url === '/api/payments')
      .flush({ items, totals: { USD: 30.3, LBP: 1000000 } });
    fixture.detectChanges();
    table().cardsChoice.set(false);
    fixture.detectChanges();
  });

  it('totals each currency on its own, for the filtered payments', () => {
    expect(texts('tfoot .number')).toEqual(['30.30\u00a0USD', '1,000,000\u00a0LBP']);
    table().setFilter('method', 'cash');
    fixture.detectChanges();
    expect(texts('tbody tr').length).toBe(3);
    expect(texts('tfoot .number')).toEqual(['20.20\u00a0USD', '1,000,000\u00a0LBP']);
  });

  it('totals each group', () => {
    table().table.setGrouping(['plan_name']);
    fixture.detectChanges();
    expect(texts('tr.group .toggle')).toEqual(['▸ Plan: Monthly (3)', '▸ Plan: VIP (1)']);
    expect(texts('tr.group .number')).toEqual([
      '10.10\u00a0USD',
      '1,000,000\u00a0LBP',
      '20.20\u00a0USD',
      '',
    ]);
  });

  it('searches the words on the screen, and keeps a filter when the language changes', () => {
    table().table.setGlobalFilter('admin');
    fixture.detectChanges();
    expect(texts('tbody tr').length).toBe(3);
    table().table.setGlobalFilter('card');
    fixture.detectChanges();
    expect(texts('tbody tr').length).toBe(1);

    table().table.setGlobalFilter('');
    table().setFilter('method', 'card');
    TestBed.inject(I18nService).language.set('ar');
    fixture.detectChanges();
    expect(texts('tbody tr').length).toBe(1);
    expect(texts('thead th')).toContain('⠿ طريقة الدفع');
    expect(page.querySelector('tbody')?.textContent).toContain('بطاقة');
  });

  it('exports all matching payments as safe text', () => {
    table().table.setPageSize(1);
    table().setFilter('method', 'cash');
    table().table.setGrouping(['plan_name']);
    fixture.detectChanges();
    const [header, ...rows] = tableToCsv(table().table).split('\r\n');
    expect(header).toBe('Plan,Date,Member,Method,Recorded by,Amount (USD),Amount (LBP)');
    expect(rows.length).toBe(3);
    expect(rows).toContain('VIP,2026-12-26,"\'=SUM(1), ""x""",Cash,Admin,20.2,');
  });
});
