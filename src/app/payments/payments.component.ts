import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { today } from '../core/dates';
import { PaymentList } from '../core/models/payment';
import { BalancePipe, MoneyPipe } from '../core/money';
import { PaymentService } from '../core/services/payment.service';
import { EmptyStateComponent } from '../shared/empty-state.component';
import { AddPaymentComponent } from './add-payment.component';

/** Payments of a period, by default this month so far. */
@Component({
  selector: 'app-payments',
  imports: [AddPaymentComponent, BalancePipe, EmptyStateComponent, MoneyPipe, RouterLink],
  templateUrl: './payments.component.html',
})
export class PaymentsComponent {
  readonly i18n = inject(I18nService);
  private readonly service = inject(PaymentService);
  private request?: Subscription;

  readonly from = signal(today().slice(0, 8) + '01');
  readonly to = signal(today());
  readonly result = signal<PaymentList | null>(null);
  readonly error = signal('');
  readonly adding = signal(false);

  constructor() {
    this.load();
  }

  paymentAdded(): void {
    this.adding.set(false);
    this.load();
  }

  load(): void {
    // A slow answer for an earlier period must not replace a newer one.
    this.request?.unsubscribe();
    this.result.set(null);
    this.error.set('');
    this.request = this.service.list(this.from(), this.to()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => this.error.set(this.i18n.error(error)),
    });
  }
}
