import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AddPaymentComponent } from './add-payment.component';

describe('AddPaymentComponent', () => {
  it('starts with the oldest debt, and lets the user pick another', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AddPaymentComponent);
    const http = TestBed.inject(HttpTestingController);
    const page: HTMLElement = fixture.nativeElement;
    let saved = false;
    fixture.componentInstance.saved.subscribe(() => (saved = true));
    const choose = (selector: string, value: string) => {
      const select = page.querySelector<HTMLSelectElement>(selector)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
    };
    const amount = () => page.querySelector<HTMLInputElement>('#amount')!.value;

    const debtor = { id: 7, name: 'Sara', phone: '1', since: '2026-01-01' };
    fixture.detectChanges();
    http
      .expectOne('/api/follow-up')
      .flush({ data: { unpaid: [{ ...debtor, balance: { USD: 50, LBP: 0 } }] } });
    fixture.detectChanges();
    expect(page.querySelector('#payment')).toBeNull();

    const subscription = {
      plan_name: 'Monthly',
      price: 30,
      currency: 'USD',
      starts_on: '2026-01-01',
      ends_on: '2026-01-31',
      status: 'expired',
    };
    choose('#debtor', '7');
    fixture.detectChanges();
    http.expectOne('/api/members/7').flush({
      // Newest first, as the API sends them.
      data: {
        id: 7,
        subscriptions: [
          { ...subscription, id: 3, paid: 0 },
          { ...subscription, id: 2, paid: 30 },
          { ...subscription, id: 1, paid: 10 },
        ],
      },
      last_exchange_rate: null,
    });
    fixture.detectChanges();
    expect(page.querySelectorAll('#debt option').length).toBe(2);
    expect(amount()).toBe('20');

    choose('#debt', '3');
    fixture.detectChanges();
    expect(amount()).toBe('30');

    page.querySelector<HTMLButtonElement>('#payment [type=submit]')!.click();
    http.expectOne('/api/subscriptions/3/payments').flush({ data: { id: 1 } });
    expect(saved).toBeTrue();
  });

  it('hides the debt of one member while the next one loads', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AddPaymentComponent);
    const http = TestBed.inject(HttpTestingController);
    const page: HTMLElement = fixture.nativeElement;
    const open = (id: number, name: string) => {
      fixture.componentRef.setInput('member', { id, name });
      fixture.detectChanges();
    };
    const answer = (id: number, paid: number) => {
      const debt = { id, plan_name: 'Monthly', price: 30, paid, currency: 'USD' };
      http
        .expectOne(`/api/members/${id}`)
        .flush({ data: { subscriptions: [debt] }, last_exchange_rate: null });
      fixture.detectChanges();
    };

    open(7, 'Sara');
    answer(7, 10);
    expect(page.querySelector<HTMLInputElement>('#amount')!.value).toBe('20');
    open(8, 'Omar');
    expect(page.querySelector('h2')?.textContent).toContain('Omar');
    expect(page.querySelector('#payment')).toBeNull();
    answer(8, 0);
    expect(page.querySelector<HTMLInputElement>('#amount')!.value).toBe('30');

    open(9, 'Rami');
    answer(9, 30);
    expect(page.querySelector('#payment')).toBeNull();
    expect(page.querySelector('[role=status]')?.textContent).toContain('Everything is paid');
  });
});
