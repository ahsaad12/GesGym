import { Component, OnInit, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { IsolatePipe, splitPhones } from '../core/bidi';
import { I18nService } from '../core/i18n/i18n.service';
import { dayAfter, daysBetween, today } from '../core/dates';
import { Member, Subscription, amountDue } from '../core/models/member';
import { Payment } from '../core/models/payment';
import { Plan } from '../core/models/plan';
import { Balance, BalancePipe, MoneyPipe, formatMoney } from '../core/money';
import { MemberService } from '../core/services/member.service';
import { PaymentService } from '../core/services/payment.service';
import { PlanService } from '../core/services/plan.service';
import { PaymentFormComponent } from '../payments/payment-form.component';
import { ReceiptLinkComponent } from '../receipts/receipt-link.component';
import { ReceiptPromptComponent } from '../receipts/receipt-prompt.component';
import { CheerService } from '../shared/cheer.service';

@Component({
  selector: 'app-member-detail',
  imports: [
    BalancePipe,
    IsolatePipe,
    MoneyPipe,
    PaymentFormComponent,
    ReactiveFormsModule,
    ReceiptLinkComponent,
    ReceiptPromptComponent,
    RouterLink,
  ],
  templateUrl: './member-detail.component.html',
})
export class MemberDetailComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly cheer = inject(CheerService);
  private readonly members = inject(MemberService);
  private readonly plans = inject(PlanService);
  private readonly payments = inject(PaymentService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly id = input.required({ transform: numberAttribute });
  readonly member = signal<Member | null>(null);
  readonly plansForSale = signal<Plan[]>([]);
  /** The subscription whose payment form is open. */
  readonly paying = signal<Subscription | null>(null);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);
  readonly busy = signal(false);
  readonly error = signal<unknown>(null);
  readonly balance = computed(() => {
    const total: Balance = { USD: 0, LBP: 0 };
    for (const s of this.member()?.subscriptions ?? []) total[s.currency] += amountDue(s);
    return total;
  });
  readonly lastRate = signal<number | null>(null);
  readonly amountDue = amountDue;
  readonly splitPhones = splitPhones;

  readonly subscriptionForm = this.fb.group({
    plan_id: [0, Validators.min(1)],
    starts_on: [today(), Validators.required],
  });
  ngOnInit(): void {
    this.load();
    this.plans.list().subscribe({
      next: (plans) => this.plansForSale.set(plans.filter((plan) => plan.is_active)),
      error: (error: unknown) => this.error.set(error),
    });
  }

  /** Days left including today, and the share of the subscription they make up. */
  timeLeft({ starts_on, ends_on }: Subscription): { days: number; percent: number } {
    const days = daysBetween(today(), ends_on) + 1;
    return { days, percent: (days / (daysBetween(starts_on, ends_on) + 1)) * 100 };
  }

  subscribe(): void {
    const { plan_id, starts_on } = this.subscriptionForm.getRawValue();
    this.run(this.members.subscribe(this.id(), plan_id, starts_on), () => {
      this.cheer.show('subscription');
      this.load();
    });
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
    this.load();
  }

  deleteSubscription(subscription: Subscription): void {
    if (confirm(this.i18n.texts().confirmDelete(subscription.plan_name))) {
      this.run(this.members.deleteSubscription(subscription.id));
    }
  }

  deletePayment(payment: Payment): void {
    if (confirm(
        this.i18n.texts().confirmDelete(formatMoney(payment.paid_amount, payment.paid_currency)),
      )) {
      this.run(this.payments.delete(payment.id));
    }
  }

  deleteMember(member: Member): void {
    if (confirm(this.i18n.texts().confirmDelete(member.name))) {
      this.run(this.members.delete(member.id), () => this.router.navigate(['/members']));
    }
  }

  /** Sends one change at a time, then refreshes the page. */
  private run(change: Observable<unknown>, done: () => void = () => this.load()): void {
    this.busy.set(true);
    this.error.set(null);
    this.justPaid.set(null);
    change.subscribe({
      next: () => {
        this.busy.set(false);
        this.paying.set(null);
        done();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.error.set(error);
      },
    });
  }

  private load(): void {
    this.members.get(this.id()).subscribe({
      next: ({ member, last_exchange_rate }) => {
        this.lastRate.set(last_exchange_rate);
        this.member.set(member);
        this.subscriptionForm.reset({ plan_id: 0, starts_on: this.nextStart(member) });
      },
      error: (error: unknown) => this.error.set(error),
    });
  }

  /** Renewals continue after the current subscription; otherwise start today. */
  private nextStart(member: Member): string {
    const lastDay = member.subscriptions.map((s) => s.ends_on).sort().at(-1);
    return lastDay && lastDay >= today() ? dayAfter(lastDay) : today();
  }
}
