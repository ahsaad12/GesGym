import { Component, inject, input } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { Subscription } from '@shared/payments/payment.types';

/** The coach and the classes left of a package. Shows nothing for a gym membership. */
@Component({
  selector: 'app-private-classes',
  template: `
    @let t = i18n.texts();
    @if (subscription().class_count; as count) {
      <div class="time-left">
        {{ t.roles.coach }}: <bdi>{{ subscription().coach }}</bdi><br />
        {{ t.classesLeft(count - subscription().classes_done, count) }}
      </div>
    }
  `,
})
export class PrivateClassesComponent {
  readonly i18n = inject(I18nService);
  readonly subscription =
    input.required<Pick<Subscription, 'class_count' | 'classes_done' | 'coach'>>();
}
