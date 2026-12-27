import { Component, inject, input, output } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { UnpaidMember } from '../follow-up.types';
import { ReminderLinkComponent } from './reminder-link.component';

/** What to do about a debt: record a payment, or remind the member. */
@Component({
  selector: 'app-unpaid-actions',
  imports: [ReminderLinkComponent],
  template: `
    @let t = i18n.texts();
    <button
      type="button"
      class="secondary pay"
      [attr.aria-label]="t.addPayment + ', ' + member().name"
      (click)="pay.emit()"
    >
      {{ t.addPayment }}
    </button>
    <app-reminder-link [id]="member().id" [phone]="member().phone" [text]="reminder()" />
  `,
})
export class UnpaidActionsComponent {
  readonly i18n = inject(I18nService);

  readonly member = input.required<UnpaidMember>();
  readonly reminder = input.required<string>();
  readonly pay = output();
}
