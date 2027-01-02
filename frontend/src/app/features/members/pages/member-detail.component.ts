import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import {
  DataTableColumn,
  createDataTableColumnHelper,
} from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import {
  subscriptionColumns,
  subscriptionMoneyColumns,
} from '@shared/members/subscription-columns';
import { paymentColumns } from '@shared/payments/payment-columns';
import { PaymentFormComponent } from '@shared/payments/payment-form.component';
import { Payment, Subscription, amountDue } from '@shared/payments/payment.types';
import { ReceiptPromptComponent } from '@shared/payments/receipt-prompt.component';
import { IsolatePipe, splitPhones } from '@shared/utils/bidi';
import { dayAfter, today } from '@shared/utils/dates';
import { BalancePipe, MoneyPipe, formatMoney } from '@shared/utils/money';
import { MemberStore } from '../member.store';
import { Member, SubscriptionInput } from '../members.types';
import { PaymentActionsComponent, SubscriptionActionsComponent } from './member-row-actions.component';

const subscriptionColumn = createDataTableColumnHelper<Subscription>();
const paymentColumn = createDataTableColumnHelper<Payment>();

/** A member's details, subscriptions and payments. */
@Component({
  selector: 'app-member-detail',
  imports: [
    BalancePipe,
    DataTableComponent,
    FieldErrorComponent,
    IsolatePipe,
    MoneyPipe,
    PaymentFormComponent,
    ReactiveFormsModule,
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
  /** The subscription that was just added, to be paid now or later. */
  readonly justAdded = signal<Subscription | null>(null);
  /** The payment whose receipt is being offered. */
  readonly justPaid = signal<Payment | null>(null);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly splitPhones = splitPhones;

  readonly rowId = ({ id }: { id: number }) => String(id);
  readonly subscriptionColumns = computed<DataTableColumn<Subscription>[]>(() => {
    const t = this.i18n.texts();
    const busy = this.store.busy();
    return [
      ...subscriptionColumns(this.i18n, true),
      ...subscriptionMoneyColumns(this.i18n, t.owes),
      subscriptionColumn.display({
        id: 'actions',
        header: t.actions,
        meta: { class: 'row-actions several' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(SubscriptionActionsComponent, {
            inputs: { subscription: original, busy },
            outputs: {
              pay: () => this.paying.set(original),
              delete: () => this.deleteSubscription(original),
            },
          }),
      }),
    ];
  });
  readonly paymentColumns = computed<DataTableColumn<Payment>[]>(() => {
    const { paidOn, plan, method, recordedBy, convertedAmount } = paymentColumns(this.i18n);
    const busy = this.store.busy();
    return [
      paidOn,
      plan,
      method,
      recordedBy,
      convertedAmount,
      paymentColumn.display({
        id: 'actions',
        header: this.i18n.texts().actions,
        meta: { class: 'row-actions' },
        cell: ({ row: { original } }) =>
          flexRenderComponent(PaymentActionsComponent, {
            inputs: { payment: original, busy },
            outputs: { delete: () => this.deletePayment(original) },
          }),
      }),
    ];
  });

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
    // The payment form is below the subscriptions and may be out of view.
    afterRenderEffect(() => {
      if (this.paying()) this.panel()?.nativeElement.focus({ preventScroll: true });
    });
    afterRenderEffect(() => {
      // Again after loading, because a new subscription pushes the form down.
      this.store.isLoading();
      if (this.paying()) this.panel()?.nativeElement.scrollIntoView({ block: 'center' });
    });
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
    this.store.subscribe(input, this.subscriptionForm, (added) => {
      if (amountDue(added) <= 0) {
        this.cheer.show('subscription');
        return;
      }
      // Most members pay when they renew, and the receipt follows the payment.
      // No cheer yet, because it would cover the form.
      this.justAdded.set(added);
      this.paying.set(added);
    });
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
