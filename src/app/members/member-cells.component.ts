import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';

/** A member's name in a table, leading to their page. */
@Component({
  selector: 'app-member-link',
  imports: [RouterLink],
  template: `<a [routerLink]="['/members', id()]" dir="auto">{{ name() }}</a>`,
})
export class MemberLinkComponent {
  readonly id = input.required<number>();
  readonly name = input.required<string>();
}

/** A phone number in a table. It reads left to right, also on Arabic pages. */
@Component({
  selector: 'app-phone-number',
  template: `<bdi dir="ltr">{{ phone() }}</bdi>`,
})
export class PhoneNumberComponent {
  readonly phone = input.required<string>();
}

/** A phone number in a table that starts a call. */
@Component({
  selector: 'app-phone-link',
  template: `<a [href]="'tel:' + phone()" dir="ltr">{{ phone() }}</a>`,
})
export class PhoneLinkComponent {
  readonly phone = input.required<string>();
}

/** Opens the form with a member's details. */
@Component({
  selector: 'app-edit-member-link',
  imports: [RouterLink],
  template: `<a
    class="button secondary"
    [routerLink]="['/members', id(), 'edit']"
    [attr.aria-label]="i18n.texts().edit + ' ' + name()"
    >{{ i18n.texts().edit }}</a
  >`,
})
export class EditMemberLinkComponent {
  readonly i18n = inject(I18nService);
  readonly id = input.required<number>();
  readonly name = input.required<string>();
}
