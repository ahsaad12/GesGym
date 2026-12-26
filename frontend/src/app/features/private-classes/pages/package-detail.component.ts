import { Component, computed, effect, inject, input, numberAttribute } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { flexRenderComponent } from '@tanstack/angular-table';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { createDataTableColumnHelper } from '@shared/data-table/data-table-features';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { DeleteButtonComponent } from '@shared/data-table/delete-button.component';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { PhoneLinkComponent } from '@shared/members/member-cells.component';
import { SubscriptionStatusComponent } from '@shared/members/subscription-status.component';
import { IsolatePipe } from '@shared/utils/bidi';
import { today } from '@shared/utils/dates';
import { PackageStore } from '../package.store';
import { PackageDetails } from '../private-classes.types';

type HeldClass = PackageDetails['classes'][number];

const column = createDataTableColumnHelper<HeldClass>();

/** One package: the classes done, and the form that records the next one. */
@Component({
  selector: 'app-package-detail',
  imports: [
    DataTableComponent,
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
  readonly rowId = ({ id }: HeldClass) => String(id);
  readonly columns = computed(() => {
    const t = this.i18n.texts();
    const busy = this.store.busy();
    return column.columns([
      column.accessor('held_on', {
        header: t.date,
        meta: { groupText: (month) => this.i18n.month(month) },
        enableGlobalFilter: false,
        getGroupingValue: ({ held_on }) => held_on.slice(0, 7),
        cell: (info) => this.i18n.day(info.getValue()),
      }),
      column.accessor('recorded_by', { header: t.recordedBy, meta: { class: 'wrap' } }),
      ...(this.store.isAdmin()
        ? [
            column.display({
              id: 'actions',
              header: t.actions,
              meta: { class: 'row-actions' },
              cell: ({ row: { original } }) =>
                flexRenderComponent(DeleteButtonComponent, {
                  inputs: { name: this.i18n.day(original.held_on), busy },
                  outputs: { pressed: () => this.deleteClass(original.id, original.held_on) },
                }),
            }),
          ]
        : []),
    ]);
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
