import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { dayAfter, today } from '@shared/utils/dates';
import { MemberDetailComponent } from './member-detail.component';

describe('MemberDetailComponent', () => {
  function open(endsOn: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MemberDetailComponent);
    fixture.componentRef.setInput('id', '7');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const subscription = {
      id: 3,
      plan_name: 'Monthly',
      price: 30.1,
      currency: 'USD',
      paid: 10.05,
      starts_on: '2026-01-01',
      ends_on: endsOn,
      status: 'active',
    };
    const data = { id: 7, name: 'Sara', phone: '1', subscriptions: [subscription] };
    http.expectOne('/api/members/7').flush({ data, payments: [], last_exchange_rate: 89500 });
    http.expectOne('/api/plans').flush({ data: [] });
    fixture.detectChanges();
    return { fixture, http };
  }

  it('starts a renewal the day after the current subscription', () => {
    const { fixture } = open('2090-05-31');
    expect(fixture.componentInstance.subscriptionForm.value.starts_on).toBe(dayAfter('2090-05-31'));
  });

  it('starts today when the last subscription has expired', () => {
    const { fixture } = open('2020-05-31');
    expect(fixture.componentInstance.subscriptionForm.value.starts_on).toBe(today());
  });

  it('suggests the exact remaining amount as the payment', () => {
    const { fixture, http } = open('2090-05-31');
    fixture.nativeElement.querySelector('#subscriptions button').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('#payment button[type=submit]').click();
    const request = http.expectOne('/api/subscriptions/3/payments');
    expect(request.request.body).toEqual({
      amount: 20.05,
      currency: 'USD',
      exchange_rate: null,
      method: 'cash',
      paid_on: today(),
    });
  });

  it('converts the remaining amount with the last rate when paying in LBP', () => {
    const { fixture, http } = open('2090-05-31');
    fixture.nativeElement.querySelector('#subscriptions button').click();
    fixture.detectChanges();
    const currency = fixture.nativeElement.querySelector('#payment select');
    currency.value = 'LBP';
    currency.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('#payment button[type=submit]').click();
    const { body } = http.expectOne('/api/subscriptions/3/payments').request;
    expect([body.amount, body.currency, body.exchange_rate]).toEqual([1794475, 'LBP', 89500]);
  });
});
