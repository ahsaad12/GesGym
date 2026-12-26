import { Component, computed, inject, output, signal } from '@angular/core';
import { Subscription as Request } from 'rxjs';

import { IsolatePipe } from '../core/bidi';
import { I18nService } from '../core/i18n/i18n.service';
import { MemberDetails, Subscription, amountDue } from '../core/models/member';
import { UnpaidMember } from '../core/models/follow-up';
import { Payment } from '../core/models/payment';
import { BalancePipe, MoneyPipe } from '../core/money';
import { FollowUpService } from '../core/services/follow-up.service';
import { MemberService } from '../core/services/member.service';
import { PaymentFormComponent } from './payment-form.component';

/** Picks a member who owes money, then records their payment. */
@Component({
  selector: 'app-add-payment',
  imports: [BalancePipe, IsolatePipe, MoneyPipe, PaymentFormComponent],
  templateUrl: './add-payment.component.html',
})
export class AddPaymentComponent {
  readonly i18n = inject(I18nService);
  private readonly members = inject(MemberService);
  private request?: Request;

  readonly saved = output<Payment>();
  readonly cancelled = output<void>();

  readonly debtors = signal<UnpaidMember[] | null>(null);
  readonly details = signal<MemberDetails | null>(null);
  readonly subscription = signal<Subscription | null>(null);
  readonly error = signal<unknown>(null);
  /** Oldest first, because that debt is usually paid first. */
  readonly unpaid = computed(() =>
    (this.details()?.member.subscriptions ?? []).filter((s) => amountDue(s) > 0).reverse(),
  );
  readonly amountDue = amountDue;

  constructor() {
    inject(FollowUpService)
      .get(7)
      .subscribe({
        next: ({ unpaid }) =>
          this.debtors.set(unpaid.sort((a, b) => a.name.localeCompare(b.name))),
        error: (error: unknown) => this.error.set(error),
      });
  }

  chooseMember(id: number): void {
    // A slow answer for an earlier choice must not replace a newer one.
    this.request?.unsubscribe();
    this.details.set(null);
    this.subscription.set(null);
    this.error.set(null);
    this.request = this.members.get(id).subscribe({
      next: (details) => {
        this.details.set(details);
        this.subscription.set(this.unpaid()[0] ?? null);
      },
      error: (error: unknown) => this.error.set(error),
    });
  }

  chooseSubscription(id: number): void {
    this.subscription.set(this.unpaid().find((s) => s.id === id) ?? null);
  }
}
