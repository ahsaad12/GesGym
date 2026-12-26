import { Component, computed, inject, input } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { Subscription } from '@shared/payments/payment.types';
import { daysBetween, today } from '@shared/utils/dates';

/** Whether a subscription is running, and how much of it is left. */
@Component({
  selector: 'app-subscription-status',
  template: `
    @let t = i18n.texts();
    <span class="status" [class]="subscription().status">
      {{ t.statuses[subscription().status] }}
    </span>
    @if (subscription().status === 'active') {
      <div class="time-left">
        <span class="fuel"><span [style.--left]="left().percent"></span></span>
        {{ t.timeLeft(left().days) }}
      </div>
    }
  `,
})
export class SubscriptionStatusComponent {
  readonly i18n = inject(I18nService);
  readonly subscription = input.required<Pick<Subscription, 'starts_on' | 'ends_on' | 'status'>>();

  /** Days left including today, and the share of the subscription they make up. */
  readonly left = computed(() => {
    const { starts_on, ends_on } = this.subscription();
    const days = daysBetween(today(), ends_on) + 1;
    return {
      days,
      percent: (days / (daysBetween(starts_on, ends_on) + 1)) * 100,
    };
  });
}
