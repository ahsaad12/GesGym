import { Component, computed, inject, input } from '@angular/core';

import { I18nService } from '../core/i18n/i18n.service';
import { Payment } from '../core/models/payment';
import { formatMoney } from '../core/money';
import { whatsAppNumber, whatsAppUrl } from '../core/whatsapp';

/** Opens WhatsApp with a payment's receipt, or shows nothing without a usable number. */
@Component({
  selector: 'app-receipt-link',
  template: `
    @if (url(); as url) {
      <a
        class="button secondary"
        target="_blank"
        rel="noopener noreferrer"
        [href]="url"
        [title]="i18n.texts().sendOnWhatsApp"
        >{{ label() }}</a
      >
    }
  `,
})
export class ReceiptLinkComponent {
  readonly i18n = inject(I18nService);

  readonly payment = input.required<Payment>();
  readonly label = input.required<string>();

  readonly url = computed(() => {
    const number = whatsAppNumber(this.payment().member_phone);
    return number && whatsAppUrl(number, this.receipt());
  });

  /** Written in the language the app is showing. */
  private readonly receipt = computed(() => {
    const t = this.i18n.texts();
    const p = this.payment();
    const paid = formatMoney(p.paid_amount, p.paid_currency);
    const converted = p.exchange_rate
      ? ' ' +
        t.convertedAt(formatMoney(p.amount, p.currency), formatMoney(p.exchange_rate, 'LBP'))
      : '';
    return [
      `*${t.receipt.title(p.id)}*`,
      `${t.name}: ${p.member_name}`,
      `${t.plan}: ${p.plan_name}`,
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
