import { Component, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { PaymentFormComponent } from '@shared/payments/payment-form.component';
import { Payment, Subscription, amountDue } from '@shared/payments/payment.types';
import { ReceiptLinkComponent } from '@shared/payments/receipt-link.component';
import { ReceiptPromptComponent } from '@shared/payments/receipt-prompt.component';
import { IsolatePipe, splitPhones } from '@shared/utils/bidi';
import { dayAfter, daysBetween, today } from '@shared/utils/dates';
import { BalancePipe, MoneyPipe, formatMoney } from '@shared/utils/money';
import { MemberStore } from '../member.store';
import { Member } from '../members.types';

/** A member's details, subscriptions and payments. */
@Component({
  selector: 'app-member-detail',
  imports: [
    BalancePipe,
    FieldErrorComponent,
    IsolatePipe,
    MoneyPipe,
    PaymentFormComponent,
    ReactiveFormsModule,
    ReceiptLinkComponent,
    ReceiptPromptComponent,
    RouterLink,
  ],
  providers: [MemberStore],
  templateUrl: './member-detail.component.html',
})
export class MemberDetailComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MemberStore);
  private readonly cheer = inject(CheerService);
  private readonly router = inject(Router);

  readonly id = input.required({ transform: numberAttribute });
  /** The subscription whose payment form is open. */
  readonly paying = signal<Subscription | null>(null);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);
  readonly amountDue = amountDue;
  readonly splitPhones = splitPhones;

  readonly subscriptionForm = inject(NonNullableFormBuilder).group({
    plan_id: [0, Validators.min(1)],
    starts_on: [today(), Validators.required],
  });

  constructor() {
    this.store.loadPlans();
    effect(() => this.store.open(this.id()));
    effect(() => {
      const member = this.store.member();
      if (member) {
        untracked(() =>
          this.subscriptionForm.reset({ plan_id: 0, starts_on: nextStart(member) }),
        );
      }
    });
  }

  /** Days left including today, and the share of the subscription they make up. */
  timeLeft({ starts_on, ends_on }: Subscription): { days: number; percent: number } {
    const days = daysBetween(today(), ends_on) + 1;
    return { days, percent: (days / (daysBetween(starts_on, ends_on) + 1)) * 100 };
  }

  subscribe(): void {
    this.closePanels();
    this.store.subscribe(this.subscriptionForm.getRawValue(), this.subscriptionForm, () =>
      this.cheer.show('subscription'),
    );
  }

  /** What a converted payment was worth, or nothing when no conversion was needed. */
  conversion(payment: Payment): string {
    if (!payment.exchange_rate) return '';
    return this.i18n
      .texts()
      .convertedAt(
        formatMoney(payment.amount, payment.currency),
        formatMoney(payment.exchange_rate, 'LBP'),
      );
  }

  paid(payment: Payment): void {
    this.paying.set(null);
    this.justPaid.set(payment);
    this.store.reload();
  }

  deleteSubscription({ id, plan_name }: Subscription): void {
    if (this.confirmDelete(plan_name)) this.store.deleteSubscription(id);
  }

  deletePayment({ id, paid_amount, paid_currency }: Payment): void {
    if (this.confirmDelete(formatMoney(paid_amount, paid_currency))) this.store.deletePayment(id);
  }

  deleteMember({ name }: Member): void {
    if (this.confirmDelete(name)) this.store.delete(() => this.router.navigate(['/members']));
  }

  private confirmDelete(what: string): boolean {
    const isSure = confirm(this.i18n.texts().confirmDelete(what));
    if (isSure) this.closePanels();
    return isSure;
  }

  private closePanels(): void {
    this.paying.set(null);
    this.justPaid.set(null);
  }
}

/** Renewals continue after the current subscription; otherwise start today. */
function nextStart(member: Member): string {
  const lastDay = member.subscriptions
    .map((subscription) => subscription.ends_on)
    .sort()
    .at(-1);
  return lastDay && lastDay >= today() ? dayAfter(lastDay) : today();
}
