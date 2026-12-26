import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { WhatsAppLinkComponent } from '@shared/whatsapp/whatsapp-link.component';

/** Opens WhatsApp with a reminder, or the member's form when their number is wrong. */
@Component({
  selector: 'app-reminder-link',
  imports: [RouterLink, WhatsAppLinkComponent],
  template: `
    <app-whatsapp-link [phone]="phone()" [text]="text()" [label]="i18n.texts().remind">
      <a [routerLink]="['/members', id(), 'edit']">{{ i18n.texts().fixPhone }}</a>
    </app-whatsapp-link>
  `,
})
export class ReminderLinkComponent {
  readonly i18n = inject(I18nService);

  readonly id = input.required<number>();
  readonly phone = input.required<string>();
  readonly text = input.required<string>();
}
