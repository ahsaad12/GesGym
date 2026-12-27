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
    { refreshOnReturn: true },
  );

  readonly membership = this.answer.data;
  readonly isLoading = this.answer.isLoading;
  readonly error = this.answer.error;

  readonly subscriptions = computed(() => this.membership()?.subscriptions ?? []);
  readonly payments = computed(() => this.membership()?.payments ?? []);
  private readonly memberships = computed(() =>
    this.subscriptions().filter((s) => !s.class_count),
  );
  /** The one that runs today. The newest, when several do. */
  readonly current = computed(() => this.memberships().find((s) => s.status === 'active'));
  /** The first one that has not started. */
  readonly next = computed(() =>
    this.memberships()
      .filter((s) => s.status === 'upcoming')
      .at(-1),
  );
  /** Private classes that can still be used. */
  readonly packages = computed(() =>
    this.subscriptions().filter(
      (s) => s.class_count && s.classes_done < s.class_count && s.status !== 'expired',
    ),
  );
  readonly balance = computed(() => totalDue(this.subscriptions()));
  readonly owes = computed(() => this.balance().USD > 0 || this.balance().LBP > 0);
}
