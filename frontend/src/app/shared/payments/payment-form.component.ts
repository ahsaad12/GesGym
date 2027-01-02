import { Component, DestroyRef, effect, inject, input, output, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { I18nService } from '@core/i18n/i18n.service';
import { today } from '@shared/utils/dates';
import { Payment, PaymentMethod, Subscription, amountDue } from './payment.types';
import { Currency, coverAmount } from '@shared/utils/money';
import { FieldErrorComponent } from '../forms/field-error.component';
import { showServerErrors } from '../forms/server-errors';
import { Action } from '../api/action';
import { PaymentFormApi } from './payment-form.api';
import { CheerService } from '@shared/cheer/cheer.service';

/** Records a payment for one subscription, suggesting the full debt. */
@Component({
  selector: 'app-payment-form',
  imports: [FieldErrorComponent, ReactiveFormsModule],
  templateUrl: './payment-form.component.html',
})
export class PaymentFormComponent {
  readonly i18n = inject(I18nService);
  private readonly cheer = inject(CheerService);
  private readonly api = inject(PaymentFormApi);
  private readonly recording = new Action();
  private readonly fb = inject(NonNullableFormBuilder);

  readonly subscription = input.required<Subscription>();
  /** Suggested when the payment is in the other currency. */
  readonly lastRate = input<number | null>(null);
  readonly saved = output<Payment>();
  readonly cancelled = output<void>();

  readonly busy = this.recording.busy;
  readonly error = this.recording.error;
  readonly form = this.fb.group({
    currency: this.fb.control<Currency>('USD'),
    exchange_rate: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(1e6)]),
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    method: this.fb.control<PaymentMethod>('cash'),
    paid_on: [today(), Validators.required],
  });
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    effect(() => {
      const subscription = this.subscription();
      this.recording.clearError();
      this.form.reset({
        currency: subscription.currency,
        // Not tracked: a new rate must not replace what was typed.
        exchange_rate: untracked(this.lastRate),
        amount: amountDue(subscription),
        method: 'cash',
        paid_on: today(),
      });
    });
  }

  needsRate(): boolean {
    return this.form.getRawValue().currency !== this.subscription().currency;
  }

  canPay(): boolean {
    const hasRate = !!this.form.getRawValue().exchange_rate;
    return this.form.valid && (hasRate || !this.needsRate());
  }

  /** Suggests the full debt again after the currency or the rate changed. */
  suggestAmount(): void {
    const { currency, exchange_rate } = this.form.getRawValue();
    const subscription = this.subscription();
    const amount =
      this.needsRate() && !exchange_rate
        ? null
        : coverAmount(amountDue(subscription), subscription.currency, currency, exchange_rate ?? 0);
    this.form.controls.amount.setValue(amount);
  }

  save(): void {
    const values = this.form.getRawValue();
    if (this.busy() || values.amount === null || !this.canPay()) return;

    const payment = {
      ...values,
      amount: values.amount,
      exchange_rate: this.needsRate() ? values.exchange_rate : null,
    };
    this.recording.run(
      this.api.record(this.subscription().id, payment),
      (saved) => {
        this.cheer.show('payment');
        // The payment is saved even if the user has left the page meanwhile.
        if (!this.destroyed) this.saved.emit(saved);
      },
      (error) => showServerErrors(this.form, error),
    );
  }
}
