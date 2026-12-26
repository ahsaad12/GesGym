import { TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { Payment } from '@shared/payments/payment.types';
import { ReceiptPromptComponent } from './receipt-prompt.component';

describe('WhatsApp receipt', () => {
  const payment: Payment = {
    id: 12,
    member_id: 7,
    member_name: 'Sara',
    member_phone: '03 123 456',
    plan_name: 'Monthly',
    starts_on: '2026-12-01',
    ends_on: '2026-12-31',
    amount: 10,
    currency: 'USD',
    paid_amount: 895000,
    paid_currency: 'LBP',
    exchange_rate: 89500,
    subscription_due: 20,
    method: 'cash',
    paid_on: '2026-12-26',
    recorded_by: 'Admin',
  };

  function open(changes: Partial<Payment> = {}) {
    const fixture = TestBed.createComponent(ReceiptPromptComponent);
    TestBed.inject(I18nService).language.set('en');
    fixture.componentRef.setInput('payment', { ...payment, ...changes });
    fixture.detectChanges();
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector('a');
    const url = link && new URL(link.href);
    const text = url?.searchParams.get('text')?.replace(/[\u2066-\u2069]/g, '') ?? '';
    return { fixture, url, text };
  }

  it('is addressed to the member and states what was paid and what is left', () => {
    const { url, text } = open();
    expect(url?.pathname).toBe('/9613123456');
    expect(text.split('\n')).toEqual([
      '*GesGym receipt no. 12*',
      'Name: Sara',
      'Plan: Monthly',
      'Dates: Dec 1, 2026 – Dec 31, 2026',
      'Paid: 895,000\u00a0LBP (10.00\u00a0USD at 89,500\u00a0LBP)',
      'Method: Cash',
      'Date: Dec 26, 2026',
      '',
      'Still owed for this subscription: 20.00\u00a0USD',
    ]);
  });

  it('says when the subscription is fully paid', () => {
    expect(open({ subscription_due: 0 }).text).toContain('Fully paid. Thank you!');
  });

  it('explains when the phone number cannot be used', () => {
    const { fixture, url } = open({ member_phone: 'none' });
    expect(url).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('no valid phone number');
  });
});
