import { Component, inject } from '@angular/core';

import { I18nService } from './i18n.service';

/** Switches between English and Arabic; labelled in the other language. */
@Component({
  selector: 'app-language-toggle',
  template: `
    <button
      type="button"
      class="secondary"
      [lang]="i18n.language() === 'ar' ? 'en' : 'ar'"
      (click)="i18n.toggle()"
    >
      {{ i18n.texts().switchLanguage }}
    </button>
  `,
})
export class LanguageToggleComponent {
  readonly i18n = inject(I18nService);
}
