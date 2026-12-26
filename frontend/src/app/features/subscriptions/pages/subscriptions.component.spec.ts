import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { MemberSubscription } from '../subscriptions.types';
import { SubscriptionFormComponent } from './subscription-form.component';
import { SubscriptionListComponent } from './subscription-list.component';

const item: MemberSubscription = {
  id: 3,
  member_id: 7,
  member_name: 'Sara',
  plan_name: 'Monthly',
  price: 30,
  currency: 'USD',
  paid: 10,
  starts_on: '2026-01-01',
  ends_on: '2026-01-31',
  status: 'expired',
  class_count: null,
  classes_done: 0,
  coach: null,
};

describe('subscriptions', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function openForm(from?: string) {
    const fixture = TestBed.createComponent(SubscriptionFormComponent);
    fixture.componentRef.setInput('id', '3');
    fixture.componentRef.setInput('from', from);
    fixture.detectChanges();
    http.expectOne('/api/subscriptions/3').flush({ data: item });
    fixture.detectChanges();
    const save = () => {
      fixture.nativeElement.querySelector('[type=submit]').click();
      fixture.detectChanges();
    };
    const errors = () =>
      [...fixture.nativeElement.querySelectorAll('.error')].map((e: HTMLElement) =>
        e.textContent!.replace(/[\u2066-\u2069]/g, '').trim(),
      );
    return { form: fixture.componentInstance.form, save, errors, fixture };
  }

  it('lists all members with what they owe, and filters', () => {
    const fixture = TestBed.createComponent(SubscriptionListComponent);
    fixture.detectChanges();
    const answer = () => {
      const waiting = http.expectOne(({ url }) => url === '/api/subscriptions');
      waiting.flush({
        data: [item],
        meta: { total: 1 },
        filters: { plans: [{ id: 4, name: 'Monthly' }] },
      });
      fixture.detectChanges();
      return waiting.request.params.toString();
    };
    answer();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('20.00');
    expect(page.querySelector('[href="/subscriptions/3/edit"]')!.getAttribute('aria-label')).toBe(
      'Edit Monthly, Sara',
    );
    fixture.debugElement
      .query(By.directive(DataTableComponent))
      .componentInstance.setFilter('payment', 'unpaid');
    fixture.detectChanges();
    expect(answer()).toBe('payment=unpaid&page=1&per_page=10');
  });

  it('changes the dates and price, and returns to where it was opened', () => {
    for (const [from, target] of [
      ['member', ['/members', 7]],
      ['members', ['/members']],
      [undefined, ['/subscriptions']],
    ] as const) {
      const navigate = jasmine.createSpy();
      TestBed.inject(Router).navigate = navigate;
      const { form, save } = openForm(from);
      expect(form.getRawValue()).toEqual({
        starts_on: '2026-01-01',
        ends_on: '2026-01-31',
        price: 30,
      });
      form.patchValue({ ends_on: '2026-02-07', price: 25 });
      save();
      const request = http.expectOne({ method: 'PUT', url: '/api/subscriptions/3' });
      expect(request.request.body).toEqual({
        starts_on: '2026-01-01',
        ends_on: '2026-02-07',
        price: 25,
      });
      request.flush({ data: item });
      expect(navigate).toHaveBeenCalledOnceWith([...target]);
    }
  });

  it('refuses a price below what was paid, and shows the messages of the server', () => {
    const { form, save, errors, fixture } = openForm();
    form.patchValue({ price: 9 });
    save();
    expect(errors()).toEqual(['The price cannot be less than the 10.00\u00a0USD already paid.']);
    form.patchValue({ price: 10, ends_on: '2025-12-31' });
    save();
    http
      .expectOne('/api/subscriptions/3')
      .flush(
        { message: 'x', errors: { ends_on: ['Too early.'] } },
        { status: 422, statusText: 'x' },
      );
    fixture.detectChanges();
    expect(errors()).toEqual(['Too early.']);
  });
});
