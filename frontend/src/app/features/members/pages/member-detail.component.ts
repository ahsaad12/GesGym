import { Component, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { PrivateClassesComponent } from '@shared/members/private-classes.component';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { conversion } from '@shared/payments/conversion';
import { PaymentFormComponent } from '@shared/payments/payment-form.component';
import { Payment, Subscription, amountDue } from '@shared/payments/payment.types';
import { ReceiptLinkComponent } from '@shared/payments/receipt-link.component';
import { ReceiptPromptComponent } from '@shared/payments/receipt-prompt.component';
import { IsolatePipe, splitPhones } from '@shared/utils/bidi';
import { dayAfter, today } from '@shared/utils/dates';
import { BalancePipe, MoneyPipe, formatMoney } from '@shared/utils/money';
import { MemberStore } from '../member.store';
import { Member, SubscriptionInput } from '../members.types';

/** A member's details, subscriptions and payments. */
@Component({
  selector: 'app-member-detail',
  imports: [
    BalancePipe,
    FieldErrorComponent,
    IsolatePipe,
    MoneyPipe,
    PaymentFormComponent,
    PrivateClassesComponent,
    ReactiveFormsModule,
    ReceiptLinkComponent,
    ReceiptPromptComponent,
    RouterLink,
    SubscriptionStatusComponent,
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
  readonly conversion = conversion;
  readonly splitPhones = splitPhones;

  readonly subscriptionForm = inject(NonNullableFormBuilder).group({
    plan_id: [0, Validators.min(1)],
    starts_on: [today(), Validators.required],
    coach_id: [{ value: 0, disabled: true }, Validators.min(1)],
  });

  constructor() {
    this.subscriptionForm.controls.plan_id.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((id) => this.planChosen(id));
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

  /** Private classes need a coach and start today. A membership continues the last one. */
  private planChosen(id: number): void {
    const { coach_id, starts_on } = this.subscriptionForm.controls;
    const hasClasses = !!this.store.plansForSale().find((plan) => plan.id === id)?.class_count;
    this.store.needsCoach.set(hasClasses);
    if (hasClasses) coach_id.enable();
    else coach_id.disable();
    const member = this.store.member();
    if (member && !starts_on.dirty) starts_on.setValue(hasClasses ? today() : nextStart(member));
  }

  subscribe(): void {
    this.closePanels();
    // Leaves out the coach of a normal membership.
    const input = this.subscriptionForm.value as SubscriptionInput;
    this.store.subscribe(input, this.subscriptionForm, () =>
      this.cheer.show('subscription'),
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

/** Renewals continue after the current membership; otherwise start today. */
function nextStart(member: Member): string {
  const lastDay = member.subscriptions
    .filter((subscription) => !subscription.class_count)
    .map((subscription) => subscription.ends_on)
    .sort()
    .at(-1);
  return lastDay && lastDay >= today() ? dayAfter(lastDay) : today();
}
