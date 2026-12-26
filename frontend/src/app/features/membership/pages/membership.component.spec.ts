import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { Subscription } from '@shared/payments/payment.types';
import { addDays, today } from '@shared/utils/dates';
import { Membership } from '../membership.types';
import { MembershipComponent } from './membership.component';

describe('MembershipComponent', () => {
  let fixture: ComponentFixture<MembershipComponent>;
  let http: HttpTestingController;

  const subscription = (values: Partial<Subscription>): Subscription => ({
    id: 1,
    plan_name: 'Monthly',
    price: 30,
    currency: 'USD',
    paid: 30,
    starts_on: today(),
    ends_on: addDays(today(), 9),
    status: 'active',
    class_count: null,
    classes_done: 0,
    coach: null,
    ...values,
  });
  const text = (selector: string) =>
    fixture.nativeElement.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim();

  function answer(values: Partial<Membership>): void {
    http
      .expectOne('/api/membership')
      .flush({ data: { name: 'Sara', subscriptions: [], payments: [], ...values } });
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MembershipComponent);
    fixture.detectChanges();
  });

  it('shows the days left, the debt and converted payments', () => {
    answer({
      subscriptions: [
        subscription({ id: 2, plan_name: 'Next', status: 'upcoming', paid: 0 }),
        subscription({ paid: 19.5 }),
      ],
      payments: [
        {
          id: 1,
          plan_name: 'Monthly',
          amount: 10,
          currency: 'USD',
          paid_amount: 895000,
          paid_currency: 'LBP',
          exchange_rate: 89500,
          method: 'cash',
          paid_on: today(),
        },
      ],
    });
    expect(text('#current')).toContain('Monthly');
    expect(text('#current')).toContain('10 days left');
    expect(text('#owed')).toContain('40.50');
    expect(text('#payments')).toContain('895,000');
    expect(text('#payments')).toContain('89,500');
  });

  it('shows the first day of a membership that has not started', () => {
    answer({ subscriptions: [subscription({ status: 'upcoming' })] });
    expect(text('#current')).toContain('First day');
    expect(text('#owed')).toBe('Everything is paid. Thank you!');
  });

  it('tells who has no membership what to do', () => {
    answer({ subscriptions: [subscription({ status: 'expired' })] });
    expect(text('app-empty-state')).toContain('Ask at the gym to renew it.');
  });

  it('shows private classes apart from the membership', () => {
    const days = [today(), addDays(today(), -3)];
    answer({
      subscriptions: [
        subscription({ plan_name: 'Private', class_count: 10, classes_done: 2, coach: 'Karim', class_days: days }),
        subscription({ id: 2, plan_name: 'Used up', class_count: 1, classes_done: 1, coach: 'Karim' }),
      ],
    });
    expect(text('app-empty-state')).toContain('You have no active membership.');
    expect(text('#current')).toBeUndefined();
    expect(fixture.nativeElement.querySelectorAll('.private-package').length).toBe(1);
    expect(text('.private-package')).toContain('Coach: Karim');
    expect(text('.private-package')).toContain('8 of 10 classes left');
    expect(fixture.nativeElement.querySelectorAll('.private-package li').length).toBe(2);
  });

  it('says when it cannot be loaded', () => {
    http.expectOne('/api/membership').error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(text('[role=alert]')).toBe('Cannot reach the server. Please try again.');
  });
});
