import { Component, effect, inject, input, numberAttribute } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { PhoneLinkComponent } from '@shared/members/member-cells.component';
import { PrivateClassesComponent } from '@shared/members/private-classes.component';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { MemberStore } from '../member.store';

/** What a coach sees of a member: how to reach them and until when they can train. */
@Component({
  selector: 'app-member-profile',
  imports: [PhoneLinkComponent, PrivateClassesComponent, SubscriptionStatusComponent],
  providers: [MemberStore],
  templateUrl: './member-profile.component.html',
})
export class MemberProfileComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MemberStore);
  readonly id = input.required({ transform: numberAttribute });

  constructor() {
    effect(() => this.store.open(this.id()));
  }
}
