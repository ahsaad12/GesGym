import { Component, inject, input, output } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';

/** Deletes the row it is in. */
@Component({
  selector: 'app-delete-button',
  template: `<button
    type="button"
    class="danger"
    [disabled]="busy()"
    [attr.aria-label]="i18n.texts().delete + ' ' + name()"
    (click)="pressed.emit()"
  >
    {{ i18n.texts().delete }}
  </button>`,
})
export class DeleteButtonComponent {
  readonly i18n = inject(I18nService);
  /** What is deleted, for screen readers. */
  readonly name = input.required<string>();
  readonly busy = input(false);
  readonly pressed = output();
}
