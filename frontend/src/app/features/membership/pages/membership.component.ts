import { Component, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import { PrivateClassesComponent } from '@shared/members/private-classes.component';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { conversion } from '@shared/payments/conversion';
import { amountDue } from '@shared/payments/payment.types';
import { BalancePipe, MoneyPipe } from '@shared/utils/money';
import { MembershipStore } from '../membership.store';

/** The only page of a client besides their account: how long they can train, and what they owe. */
@Component({
  selector: 'app-membership',
  imports: [
    BalancePipe,
    EmptyStateComponent,
    MoneyPipe,
    PrivateClassesComponent,
    SubscriptionStatusComponent,
  ],
  providers: [MembershipStore],
  templateUrl: './membership.component.html',
})
export class MembershipComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MembershipStore);
  readonly amountDue = amountDue;
  readonly conversion = conversion;
}
