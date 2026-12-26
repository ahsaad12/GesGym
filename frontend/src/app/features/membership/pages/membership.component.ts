import { Component, computed, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { DataTableColumn } from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/kilo/empty-state.component';
import {
  subscriptionColumns,
  subscriptionMoneyColumns,
} from '@shared/members/subscription-columns';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { paymentColumns } from '@shared/payments/payment-columns';
import { BalancePipe } from '@shared/utils/money';
import { MembershipStore } from '../membership.store';
import { OwnPayment } from '../membership.types';

/** The only page of a client besides their account: how long they can train, and what they owe. */
@Component({
  selector: 'app-membership',
  imports: [BalancePipe, DataTableComponent, EmptyStateComponent, SubscriptionStatusComponent],
  providers: [MembershipStore],
  templateUrl: './membership.component.html',
})
export class MembershipComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MembershipStore);
  readonly rowId = ({ id }: { id: number }) => String(id);
  readonly subscriptionColumns = computed(() => [
    ...subscriptionColumns(this.i18n),
    ...subscriptionMoneyColumns(this.i18n, this.i18n.texts().stillOwed),
  ]);
  readonly paymentColumns = computed<DataTableColumn<OwnPayment>[]>(() => {
    const { paidOn, plan, method, convertedAmount } = paymentColumns<OwnPayment>(this.i18n);
    return [paidOn, plan, method, convertedAmount];
  });
}
