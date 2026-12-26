import { Component, inject, output } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { PaymentFormComponent } from '@shared/payments/payment-form.component';
import { Payment, amountDue } from '@shared/payments/payment.types';
import { IsolatePipe } from '@shared/utils/bidi';
import { BalancePipe, MoneyPipe } from '@shared/utils/money';
import { AddPaymentStore } from '../add-payment.store';

/** Picks a member who owes money, then records their payment. */
@Component({
  selector: 'app-add-payment',
  imports: [BalancePipe, IsolatePipe, MoneyPipe, PaymentFormComponent],
  providers: [AddPaymentStore],
  templateUrl: './add-payment.component.html',
})
export class AddPaymentComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(AddPaymentStore);

  readonly saved = output<Payment>();
  readonly cancelled = output<void>();
  readonly amountDue = amountDue;
}
