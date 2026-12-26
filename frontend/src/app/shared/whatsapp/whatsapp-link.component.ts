import { Component, computed, inject, input } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { whatsAppNumber, whatsAppUrl } from '@shared/whatsapp/whatsapp';

/**
 * Opens WhatsApp with a message ready to send. Without a usable number it shows
 * the content placed inside it instead.
 */
@Component({
  selector: 'app-whatsapp-link',
  template: `
    @if (url(); as url) {
      <a
        class="button secondary"
        target="_blank"
        rel="noopener noreferrer"
        [href]="url"
        [title]="i18n.texts().sendOnWhatsApp"
        >{{ label() }}</a
      >
    } @else {
      <ng-content />
    }
  `,
})
export class WhatsAppLinkComponent {
  readonly i18n = inject(I18nService);

  readonly phone = input.required<string>();
  readonly text = input.required<string>();
  readonly label = input.required<string>();

  readonly url = computed(() => {
    const number = whatsAppNumber(this.phone());
    return number && whatsAppUrl(number, this.text());
  });
}
