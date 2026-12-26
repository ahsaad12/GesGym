import { Component, inject, input, output } from '@angular/core';

import { I18nService } from '../core/i18n/i18n.service';

/** The buttons of a plan in the table. */
@Component({
  selector: 'app-plan-actions',
  template: `
    @let t = i18n.texts();
    <button
      type="button"
      class="secondary"
      [attr.aria-label]="t.edit + ' ' + name()"
      (click)="edit.emit()"
    >
      {{ t.edit }}
    </button>
    <button
      type="button"
      class="danger"
      [disabled]="busy()"
      [attr.aria-label]="t.delete + ' ' + name()"
      (click)="delete.emit()"
    >
      {{ t.delete }}
    </button>
  `,
})
export class PlanActionsComponent {
  readonly i18n = inject(I18nService);

  readonly name = input.required<string>();
  readonly busy = input(false);
  readonly edit = output();
  readonly delete = output();
}
