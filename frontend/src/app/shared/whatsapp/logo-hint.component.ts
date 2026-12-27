import { Component, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { LogoCopyService } from './logo-copy.service';

/** Explains how the logo gets into a WhatsApp message, when the gym has one. */
@Component({
  selector: 'app-logo-hint',
  template: `
    @if (logo.available()) {
      <p class="logo-hint">{{ i18n.texts().pasteLogo }}</p>
    }
  `,
})
export class LogoHintComponent {
  readonly i18n = inject(I18nService);
  readonly logo = inject(LogoCopyService);
}
