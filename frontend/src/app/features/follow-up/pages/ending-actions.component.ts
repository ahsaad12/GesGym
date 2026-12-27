import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { EndingMembership } from '../follow-up.types';
import { ReminderLinkComponent } from './reminder-link.component';

/** What to do about a membership that ends: remind the member, or renew it on their page. */
@Component({
  selector: 'app-ending-actions',
  imports: [ReminderLinkComponent, RouterLink],
  template: `
    @let t = i18n.texts();
    <app-reminder-link [id]="member().id" [phone]="member().phone" [text]="reminder()" />
    <a
      class="button secondary renew"
      [routerLink]="['/members', member().id]"
      [attr.aria-label]="t.addSubscription + ', ' + member().name"
      >{{ t.addSubscription }}</a
    >
  `,
})
export class EndingActionsComponent {
  readonly i18n = inject(I18nService);

  readonly member = input.required<EndingMembership>();
  readonly reminder = input.required<string>();
}
