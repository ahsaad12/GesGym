import { Component, computed, effect, inject, input, numberAttribute } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { PhoneLinkComponent } from '@shared/members/member-cells.component';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { IsolatePipe } from '@shared/utils/bidi';
import { today } from '@shared/utils/dates';
import { PackageStore } from '../package.store';

/** One package: the classes done, and the form that records the next one. */
@Component({
  selector: 'app-package-detail',
  imports: [
    FieldErrorComponent,
    IsolatePipe,
    PhoneLinkComponent,
    ReactiveFormsModule,
    RouterLink,
    SubscriptionStatusComponent,
  ],
  providers: [PackageStore],
  templateUrl: './package-detail.component.html',
})
export class PackageDetailComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(PackageStore);
  private readonly cheer = inject(CheerService);

  readonly id = input.required({ transform: numberAttribute });
  readonly form = inject(NonNullableFormBuilder).group({
    held_on: [today(), Validators.required],
  });
  /** The last day that can be recorded. */
  readonly lastDay = computed(() => {
    const endsOn = this.store.package()?.ends_on ?? '';
    return endsOn < today() ? endsOn : today();
  });

  constructor() {
    effect(() => this.store.open(this.id()));
    effect(() => {
      // An ended package can still get a class that was forgotten.
      if (this.store.package()) this.form.controls.held_on.setValue(this.lastDay());
    });
  }

  record(): void {
    this.store.record(this.form.getRawValue().held_on, this.form, () => this.cheer.show('class'));
  }

  deleteClass(id: number, heldOn: string): void {
    if (confirm(this.i18n.texts().confirmDelete(this.i18n.day(heldOn)))) this.store.deleteClass(id);
  }
}
