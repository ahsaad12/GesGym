import { NgTemplateOutlet } from '@angular/common';
import { Component, effect, inject, input, output } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { IsolatePipe } from '../utils/bidi';
import { BalancePipe, MoneyPipe } from '../utils/money';
import { AddPaymentStore } from './add-payment.store';
import { PaymentFormComponent } from './payment-form.component';
import { Payment, amountDue } from './payment.types';

/** Records a payment of `member`, or of someone picked from everyone who owes money. */
@Component({
  selector: 'app-add-payment',
  imports: [BalancePipe, IsolatePipe, MoneyPipe, NgTemplateOutlet, PaymentFormComponent],
  providers: [AddPaymentStore],
  templateUrl: './add-payment.component.html',
})
export class AddPaymentComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(AddPaymentStore);

  readonly member = input<{ id: number; name: string }>();
  readonly saved = output<Payment>();
  readonly cancelled = output<void>();
  readonly amountDue = amountDue;

  constructor() {
    effect(() => {
      const member = this.member();
      if (member) this.store.chooseMember(member.id);
      else this.store.loadDebtors();
    });
  }
}
