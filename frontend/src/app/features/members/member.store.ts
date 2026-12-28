import { Injectable, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable } from 'rxjs';

import { Action } from '@shared/api/action';
import { loader } from '@shared/api/loader';
import { showServerErrors } from '@shared/forms/server-errors';
import { Subscription, totalDue } from '@shared/payments/payment.types';
import { MembersApi } from './members.api';
import { MemberInput, SubscriptionInput } from './members.types';

/** One member with their subscriptions and payments, and the changes to them. */
@Injectable()
export class MemberStore {
  private readonly api = inject(MembersApi);
  private readonly id = signal<number | undefined>(undefined);
  private readonly sellsPlans = signal<true | undefined>(undefined);
  private readonly change = new Action();
  private readonly page = loader(this.id, (id) => this.api.get(id));
  private readonly plans = loader(this.sellsPlans, () => this.api.plansForSale());
  /** Asked for once a plan with private classes is chosen. */
  readonly needsCoach = signal(false);
  private readonly coachList = loader(
    () => this.needsCoach() || undefined,
    () => this.api.coaches(),
  );

  readonly member = computed(() => this.page.data()?.data);
  readonly payments = computed(() => this.page.data()?.payments ?? []);
  readonly lastRate = computed(() => this.page.data()?.last_exchange_rate ?? null);
  readonly plansForSale = computed(() => this.plans.data() ?? []);
  readonly coaches = this.coachList.data;
  readonly balance = computed(() => totalDue(this.member()?.subscriptions ?? []));
  readonly isLoading = this.page.isLoading;
  readonly busy = this.change.busy;
  readonly error = computed(
    () =>
      this.change.error() ??
      this.page.error() ??
      this.plans.error() ??
      this.coachList.error(),
  );

  /** Loads the member with this id. */
  open(id: number): void {
    this.id.set(id);
  }

  /** Only the member's page sells plans, not the form. */
  loadPlans(): void {
    this.sellsPlans.set(true);
  }

  reload(): void {
    this.page.reload();
  }

  save(input: MemberInput, form: FormGroup, done: (id: number) => void): void {
    this.change.run(
      this.api.save(input, this.id()),
      ({ id }) => done(id),
      (error) => showServerErrors(form, error),
    );
  }

  subscribe(
    input: SubscriptionInput,
    form: FormGroup,
    done: (added: Subscription) => void,
  ): void {
    this.change.run(
      this.api.subscribe(this.id()!, input),
      (added) => {
        done(added);
        this.reload();
      },
      (error) => showServerErrors(form, error),
    );
  }

  delete(done: () => void): void {
    this.change.run(this.api.delete(this.id()!), done);
  }

  deleteSubscription(id: number): void {
    this.runAndReload(this.api.deleteSubscription(id));
  }

  deletePayment(id: number): void {
    this.runAndReload(this.api.deletePayment(id));
  }

  private runAndReload(change: Observable<unknown>): void {
    this.change.run(change, () => this.reload());
  }
}
