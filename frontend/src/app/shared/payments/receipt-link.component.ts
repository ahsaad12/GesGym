import { Component, computed, inject, input } from '@angular/core';

import { BrandStore } from '@core/brand/brand.store';
import { isolate } from '@shared/utils/bidi';
import { I18nService } from '@core/i18n/i18n.service';
import { Payment } from '@shared/payments/payment.types';
import { formatMoney } from '@shared/utils/money';
import { WhatsAppLinkComponent } from '@shared/whatsapp/whatsapp-link.component';

/** Opens WhatsApp with a payment's receipt, or shows nothing without a usable number. */
@Component({
  selector: 'app-receipt-link',
  imports: [WhatsAppLinkComponent],
  template: `
    <app-whatsapp-link [phone]="payment().member_phone" [text]="receipt()" [label]="label()" />
  `,
})
export class ReceiptLinkComponent {
  private readonly i18n = inject(I18nService);
  private readonly brand = inject(BrandStore);

  readonly payment = input.required<Payment>();
  readonly label = input.required<string>();

  /** Written in the language the app is showing. */
  readonly receipt = computed(() => {
    const t = this.i18n.texts();
    const p = this.payment();
    const paid = formatMoney(p.paid_amount, p.paid_currency);
    const converted = p.exchange_rate
      ? ' ' +
        t.convertedAt(formatMoney(p.amount, p.currency), formatMoney(p.exchange_rate, 'LBP'))
      : '';
    return [
      `*${t.receipt.title(p.id, this.brand.name())}*`,
      `${t.name}: ${isolate(p.member_name)}`,
      `${t.plan}: ${isolate(p.plan_name)}`,
      `${t.dates}: ${this.i18n.day(p.starts_on)} – ${this.i18n.day(p.ends_on)}`,
      `${t.receipt.paid}: ${paid}${converted}`,
      `${t.method}: ${t.methods[p.method]}`,
      `${t.date}: ${this.i18n.day(p.paid_on)}`,
      '',
      p.subscription_due > 0
        ? t.receipt.remaining(formatMoney(p.subscription_due, p.currency))
        : t.receipt.settled,
    ].join('\n');
  });
}
