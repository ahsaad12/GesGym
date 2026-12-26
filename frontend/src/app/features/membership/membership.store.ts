import { Injectable, computed, inject } from '@angular/core';

import { loader } from '@shared/api/loader';
import { totalDue } from '@shared/payments/payment.types';
import { MembershipApi } from './membership.api';

/** The signed-in client's own subscriptions and payments. */
@Injectable()
export class MembershipStore {
  private readonly api = inject(MembershipApi);
  private readonly answer = loader(
    () => true,
    () => this.api.get(),
  );

  readonly membership = this.answer.data;
  readonly isLoading = this.answer.isLoading;
  readonly error = this.answer.error;

  readonly subscriptions = computed(() => this.membership()?.subscriptions ?? []);
  readonly payments = computed(() => this.membership()?.payments ?? []);
  /** The one that runs today. The newest, when several do. */
  readonly current = computed(() => this.subscriptions().find((s) => s.status === 'active'));
  /** The first one that has not started. */
  readonly next = computed(() =>
    this.subscriptions()
      .filter((s) => s.status === 'upcoming')
      .at(-1),
  );
  readonly balance = computed(() => totalDue(this.subscriptions()));
  readonly owes = computed(() => this.balance().USD > 0 || this.balance().LBP > 0);
}
