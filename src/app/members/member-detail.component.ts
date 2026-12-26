import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { apiErrorMessage } from '../core/api-error';
import { dayAfter, today } from '../core/dates';
import { Member, Subscription } from '../core/models/member';
import { Payment, PaymentMethod } from '../core/models/payment';
import { Plan } from '../core/models/plan';
import { MemberService } from '../core/services/member.service';
import { PaymentService } from '../core/services/payment.service';
import { PlanService } from '../core/services/plan.service';

@Component({
  selector: 'app-member-detail',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, TitleCasePipe],
  templateUrl: './member-detail.component.html',
})
export class MemberDetailComponent implements OnInit {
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
  readonly busy = signal(false);
  readonly error = signal('');
  readonly balance = computed(() =>
    (this.member()?.subscriptions ?? []).reduce((sum, s) => sum + this.due(s), 0),
  );

  readonly subscriptionForm = this.fb.group({
    plan_id: [0, Validators.min(1)],
    starts_on: [today(), Validators.required],
  });
  readonly paymentForm = this.fb.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    method: this.fb.control<PaymentMethod>('cash'),
    paid_on: [today(), Validators.required],
  });

  ngOnInit(): void {
    this.load();
    this.plans.list().subscribe({
      next: (plans) => this.plansForSale.set(plans.filter((plan) => plan.is_active)),
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }

  due(subscription: Subscription): number {
    // Rounding removes floating point noise such as 20.049999999999997.
    return Math.round((subscription.price - subscription.paid) * 100) / 100;
  }

  subscribe(): void {
    const { plan_id, starts_on } = this.subscriptionForm.getRawValue();
    this.run(this.members.subscribe(this.id(), plan_id, starts_on));
  }

  openPayment(subscription: Subscription): void {
    this.paying.set(subscription);
    this.paymentForm.reset({ amount: this.due(subscription), method: 'cash', paid_on: today() });
  }

  pay(subscription: Subscription): void {
    this.run(this.payments.create(subscription.id, this.paymentForm.getRawValue()));
  }

  deleteSubscription(subscription: Subscription): void {
    if (confirm(`Delete the ${subscription.plan_name} subscription?`)) {
      this.run(this.members.deleteSubscription(subscription.id));
    }
  }

  deletePayment(payment: Payment): void {
    if (confirm(`Delete the payment of ${payment.amount.toFixed(2)}?`)) {
      this.run(this.payments.delete(payment.id));
    }
  }

  deleteMember(member: Member): void {
    if (confirm(`Delete ${member.name}?`)) {
      this.run(this.members.delete(member.id), () => this.router.navigate(['/members']));
    }
  }

  /** Sends one change at a time, then refreshes the page. */
  private run(change: Observable<unknown>, done: () => void = () => this.load()): void {
    this.busy.set(true);
    this.error.set('');
    change.subscribe({
      next: () => {
        this.busy.set(false);
        this.paying.set(null);
        done();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  private load(): void {
    this.members.get(this.id()).subscribe({
      next: (member) => {
        this.member.set(member);
        this.subscriptionForm.reset({ plan_id: 0, starts_on: this.nextStart(member) });
      },
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }

  /** Renewals continue after the current subscription; otherwise start today. */
  private nextStart(member: Member): string {
    const lastDay = member.subscriptions.map((s) => s.ends_on).sort().at(-1);
    return lastDay && lastDay >= today() ? dayAfter(lastDay) : today();
  }
}
