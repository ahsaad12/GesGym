import { Component, computed, effect, inject, input, numberAttribute } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { PhoneLinkComponent } from '@shared/members/member-cells.component';
import { subscriptionColumns } from '@shared/members/subscription-columns';
import { Subscription } from '@shared/payments/payment.types';
import { MemberStore } from '../member.store';

/** What a coach sees of a member: how to reach them and until when they can train. */
@Component({
  selector: 'app-member-profile',
  imports: [DataTableComponent, PhoneLinkComponent],
  providers: [MemberStore],
  templateUrl: './member-profile.component.html',
})
export class MemberProfileComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MemberStore);
  readonly id = input.required({ transform: numberAttribute });
  readonly rowId = ({ id }: Subscription) => String(id);
  readonly columns = computed(() => subscriptionColumns(this.i18n));

  constructor() {
    effect(() => this.store.open(this.id()));
  }
}
