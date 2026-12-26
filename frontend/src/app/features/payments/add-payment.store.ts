import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';

import { loader } from '@shared/api/loader';
import { amountDue } from '@shared/payments/payment.types';
import { PaymentsApi } from './payments.api';

/** Who owes money, and the debts of the chosen member. */
@Injectable()
export class AddPaymentStore {
  private readonly api = inject(PaymentsApi);
  private readonly memberId = signal<number | undefined>(undefined);
  private readonly list = loader(
    () => true,
    () => this.api.debtors(),
  );
  private readonly member = loader(this.memberId, (id) => this.api.debts(id));
  /** Nothing while another member is loading, so nobody pays for the member before. */
  private readonly debts = computed(() =>
    this.memberId() === undefined || this.member.isLoading() ? undefined : this.member.data(),
  );

  readonly debtors = computed(() =>
    this.list.data()?.slice().sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly error = computed(() => this.list.error() ?? this.member.error());
  readonly lastRate = computed(() => this.debts()?.last_exchange_rate ?? null);
  /** Oldest first, because that debt is usually paid first. */
  readonly unpaid = computed(() =>
    (this.debts()?.data.subscriptions ?? []).filter((s) => amountDue(s) > 0).reverse(),
  );
  readonly subscription = linkedSignal(() => this.unpaid().at(0) ?? null);

  chooseMember(id: number): void {
    this.memberId.set(id);
  }

  chooseSubscription(id: number): void {
    this.subscription.set(this.unpaid().find((s) => s.id === id) ?? null);
  }
}
