import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { Subscription } from '@shared/payments/payment.types';
import { PrivateClassesComponent } from './private-classes.component';

/** The plan of a subscription, with the classes left of a package. */
@Component({
  selector: 'app-plan-cell',
  imports: [PrivateClassesComponent, RouterLink],
  template: `
    @if (linked() && subscription().class_count) {
      <a [routerLink]="['/private-classes', subscription().id]">
        <bdi>{{ subscription().plan_name }}</bdi>
      </a>
    } @else {
      <bdi>{{ subscription().plan_name }}</bdi>
    }
    <app-private-classes [subscription]="subscription()" />
  `,
})
export class PlanCellComponent {
  readonly subscription = input.required<Subscription>();
  /** Whether a package leads to its classes. */
  readonly linked = input(false);
}

/** First and last day, on one line only where there is room. */
@Component({
  selector: 'app-date-range',
  template: `<span>{{ i18n.day(from()) }} –</span>&ngsp;<span>{{ i18n.day(to()) }}</span>`,
  styles: `
    :host {
      white-space: normal;
    }

    span {
      white-space: nowrap;
    }
  `,
})
export class DateRangeComponent {
  readonly i18n = inject(I18nService);
  readonly from = input.required<string>();
  readonly to = input.required<string>();
}
