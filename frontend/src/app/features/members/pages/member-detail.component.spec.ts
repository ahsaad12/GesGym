import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { dayAfter, today } from '@shared/utils/dates';
import { MemberDetailComponent } from './member-detail.component';

describe('MemberDetailComponent', () => {
  function open(endsOn: string, plans: unknown[] = []) {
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
    http.expectOne('/api/plans').flush({ data: plans });
    fixture.detectChanges();
    return { fixture, http };
  }

  it('starts a renewal the day after the current subscription', () => {
    const { fixture } = open('2090-05-31');
    expect(fixture.componentInstance.subscriptionForm.value.starts_on).toBe(dayAfter('2090-05-31'));
  });

  it('sells private classes with a coach, starting today', () => {
    const { fixture, http } = open('2090-05-31', [
      { id: 4, name: 'Private', price: 200, currency: 'USD', class_count: 10, is_active: true },
      { id: 5, name: 'Monthly', price: 30, currency: 'USD', class_count: null, is_active: true },
    ]);
    const { subscriptionForm } = fixture.componentInstance;
    const choose = (id: number) => {
      subscriptionForm.controls.plan_id.setValue(id);
      fixture.detectChanges();
    };
    choose(5);
    expect(fixture.nativeElement.querySelector('#coach')).toBeNull();
    expect(subscriptionForm.valid).toBeTrue();
    choose(4);
    http.expectOne('/api/coaches').flush({ data: [{ id: 9, name: 'Karim' }] });
    expect(subscriptionForm.valid).toBeFalse();
    subscriptionForm.controls.coach_id.setValue(9);
    fixture.componentInstance.subscribe();
    expect(http.expectOne('/api/members/7/subscriptions').request.body).toEqual({
      plan_id: 4,
      starts_on: today(),
      coach_id: 9,
    });
  });

  function renew(price: number) {
    const { fixture, http } = open('2090-05-31', [
      { id: 5, name: 'Monthly', price, currency: 'USD', class_count: null, is_active: true },
    ]);
    const page: HTMLElement = fixture.nativeElement;
    fixture.componentInstance.subscriptionForm.controls.plan_id.setValue(5);
    fixture.componentInstance.subscribe();
    http.expectOne('/api/members/7/subscriptions').flush({
      data: { id: 8, plan_name: 'Monthly', price, currency: 'USD', paid: 0 },
    });
    fixture.detectChanges();
    return { fixture, http, page };
  }

  it('asks for the payment of a renewal, then offers its receipt', () => {
    const { fixture, http, page } = renew(30);
    expect(page.querySelector('#pay-now')).not.toBeNull();
    page.querySelector<HTMLButtonElement>('#payment button[type=submit]')!.click();
    const request = http.expectOne('/api/subscriptions/8/payments');
    expect(request.request.body.amount).toBe(30);
    request.flush({
      data: {
        id: 1,
        member_name: 'Sara',
        member_phone: '03123456',
        plan_name: 'Monthly',
        starts_on: '2090-06-01',
        ends_on: '2090-06-30',
        paid_amount: 30,
        paid_currency: 'USD',
        subscription_due: 0,
        method: 'cash',
        paid_on: today(),
      },
    });
    fixture.detectChanges();
    expect(page.querySelector('#payment')).toBeNull();
    expect(page.querySelector('#receipt')).not.toBeNull();
  });

  it('opens no other payment while a renewal is being saved', () => {
    const { fixture, http } = open('2090-05-31');
    const isOff = () => fixture.nativeElement.querySelector('#subscriptions .pay').disabled;
    fixture.componentInstance.subscribe();
    fixture.detectChanges();
    expect(isOff()).toBeTrue();
    http
      .expectOne('/api/members/7/subscriptions')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(isOff()).toBeFalse();
  });

  it('keeps what was typed when the page loads again with a new rate', () => {
    const { fixture, http, page } = renew(30);
    const amount = page.querySelector<HTMLInputElement>('#amount')!;
    amount.value = '10';
    amount.dispatchEvent(new Event('input'));
    const member = fixture.componentInstance.store.member();
    const reload = http.match('/api/members/7').find((request) => !request.cancelled)!;
    reload.flush({ data: member, payments: [], last_exchange_rate: 90000 });
    fixture.detectChanges();
    expect(fixture.componentInstance.store.lastRate()).toBe(90000);
    expect(amount.value).toBe('10');
  });

  it('asks for no payment when the plan is free', () => {
    expect(renew(0).page.querySelector('#payment')).toBeNull();
  });

  it('starts today when the last subscription has expired', () => {
    const { fixture } = open('2020-05-31');
    expect(fixture.componentInstance.subscriptionForm.value.starts_on).toBe(today());
  });

  it('suggests the exact remaining amount as the payment', () => {
    const { fixture, http } = open('2090-05-31');
    fixture.nativeElement.querySelector('#subscriptions .pay').click();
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
    fixture.nativeElement.querySelector('#subscriptions .pay').click();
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
