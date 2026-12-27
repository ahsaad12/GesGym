import { Component, computed, inject, input, output } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { Payment } from '@shared/payments/payment.types';
import { LogoHintComponent } from '@shared/whatsapp/logo-hint.component';
import { whatsAppNumber } from '@shared/whatsapp/whatsapp';
import { ReceiptLinkComponent } from './receipt-link.component';

/** Offers the receipt right after a payment was saved. */
@Component({
  selector: 'app-receipt-prompt',
  imports: [LogoHintComponent, ReceiptLinkComponent],
  template: `
    @let t = i18n.texts();
    <section class="panel" id="receipt">
      <p>
        {{ canSend() ? t.offerReceipt(payment().member_name) : t.noWhatsApp(payment().member_name) }}
      </p>
      @if (canSend()) {
        <app-logo-hint />
      }
      <div class="actions">
        <app-receipt-link [payment]="payment()" [label]="t.sendOnWhatsApp" />
        <button type="button" class="secondary" (click)="closed.emit()">{{ t.close }}</button>
      </div>
    </section>
  `,
  styles: `
    p {
      margin: 0;
    }
  `,
})
export class ReceiptPromptComponent {
  readonly i18n = inject(I18nService);

  readonly payment = input.required<Payment>();
  readonly closed = output<void>();
  readonly canSend = computed(() => whatsAppNumber(this.payment().member_phone) !== null);
}
