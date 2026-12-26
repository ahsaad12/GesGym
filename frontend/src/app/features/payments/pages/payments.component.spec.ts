import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { Payment } from '@shared/payments/payment.types';
import { PaymentsComponent } from './payments.component';

describe('PaymentsComponent', () => {
  let fixture: ComponentFixture<PaymentsComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;

  const payment = {
    id: 1,
    member_id: 7,
    member_name: 'سارة',
    member_phone: '03 123 456',
    plan_name: 'Monthly',
    starts_on: '2026-12-01',
    ends_on: '2026-12-31',
    amount: 10.1,
    currency: 'USD',
    paid_amount: 10.1,
    paid_currency: 'USD',
    exchange_rate: null,
    subscription_due: 0,
    method: 'card',
    paid_on: '2026-12-26',
    recorded_by: 'Admin',
  };
  const table = () =>
    fixture.debugElement.query(By.directive(DataTableComponent))
      .componentInstance as DataTableComponent<Payment>;
  const texts = (selector: string) =>
    [...page.querySelectorAll(selector)].map((element) =>
      element.textContent!.replace(/[\u2066-\u2069⠿]/g, '').trim(),
    );

  function answer(totals: object, total = 30): URLSearchParams {
    fixture.detectChanges();
    const waiting = http.expectOne(({ url }) => url === '/api/payments');
    waiting.flush({
      data: total ? [payment] : [],
      meta: { total },
      totals,
      filters: { plans: [{ id: 5, name: 'Monthly' }], recorders: [{ id: 2, name: 'Admin' }] },
    });
    fixture.detectChanges();
    return new URLSearchParams(waiting.request.params.toString());
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentsComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
    table().cardsChoice.set(false);
  });

  afterEach(() => http.verify());

  it('shows the totals of all pages, each currency on its own', () => {
    const asked = answer({ USD: 130.3, LBP: 1000000 });
    expect(asked.get('from')).toMatch(/-01$/);
    expect(asked.has('to')).toBeTrue();
    expect(texts('tfoot .number')).toEqual(['130.30\u00a0USD', '1,000,000\u00a0LBP']);
    expect(texts('tbody tr').length).toBe(1);
  });

  it('filters by plan, and forgets that plan in another period', () => {
    answer({ USD: 1, LBP: 0 });
    expect(table().filters().map((filter) => filter.options.length)).toEqual([1, 3, 1]);
    table().setFilter('plan_id', '5');
    expect(answer({ USD: 1, LBP: 0 }).get('plan_id')).toBe('5');
    expect(page.querySelector('.export')!.getAttribute('href')).toContain('&plan_id=5&lang=en');

    const from = page.querySelector<HTMLInputElement>('.inline input')!;
    from.value = '2026-01-01';
    from.dispatchEvent(new Event('change'));
    const asked = answer({ USD: 0, LBP: 0 }, 0);
    expect(asked.get('from')).toBe('2026-01-01');
    expect(asked.has('plan_id')).toBeFalse();
    expect(page.querySelector('app-empty-state')).not.toBeNull();
  });

  it('groups the whole period, and counts again after a payment', () => {
    answer({ USD: 130.3, LBP: 1000000 });
    const counted = (count: number) => {
      fixture.detectChanges();
      const waiting = http.expectOne(({ url }) => url === '/api/payments/groups');
      waiting.flush({
        data: [{ value: 'card', count, totals: { amount: { USD: 130.3, LBP: 1000000 } } }],
      });
      fixture.detectChanges();
      return waiting.request.params;
    };
    table().setGrouping(['method']);
    const asked = counted(30);
    expect(asked.get('group_by')).toBe('method');
    expect(asked.get('from')).toMatch(/-01$/);
    expect(texts('tbody tr button')[0]).toContain('Method: Card (30)');
    expect(texts('tbody bdi')).toEqual(['130.30\u00a0USD', '1,000,000\u00a0LBP']);

    fixture.componentInstance.store.reload();
    answer({ USD: 130.3, LBP: 1000000 });
    counted(31);
    expect(texts('tbody tr button')[0]).toContain('(31)');
  });

  it('follows the language', () => {
    answer({ USD: 1, LBP: 0 });
    TestBed.inject(I18nService).language.set('ar');
    fixture.detectChanges();
    expect(texts('thead th')).toContain('طريقة الدفع');
    expect(page.querySelector('tbody')?.textContent).toContain('بطاقة');
  });
});
