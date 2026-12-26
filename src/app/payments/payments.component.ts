import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { apiErrorMessage } from '../core/api-error';
import { today } from '../core/dates';
import { PaymentList } from '../core/models/payment';
import { PaymentService } from '../core/services/payment.service';

/** Payments of a period, by default this month so far. */
@Component({
  selector: 'app-payments',
  imports: [DatePipe, DecimalPipe, RouterLink, TitleCasePipe],
  templateUrl: './payments.component.html',
})
export class PaymentsComponent {
  private readonly service = inject(PaymentService);
  private request?: Subscription;

  readonly from = signal(today().slice(0, 8) + '01');
  readonly to = signal(today());
  readonly result = signal<PaymentList | null>(null);
  readonly error = signal('');

  constructor() {
    this.load();
  }

  load(): void {
    // A slow answer for an earlier period must not replace a newer one.
    this.request?.unsubscribe();
    this.result.set(null);
    this.error.set('');
    this.request = this.service.list(this.from(), this.to()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }
}
