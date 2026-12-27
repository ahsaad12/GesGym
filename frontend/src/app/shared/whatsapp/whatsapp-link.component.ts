import { Component, DOCUMENT, computed, inject, input, signal } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { LogoCopyService } from './logo-copy.service';
import { whatsAppNumber, whatsAppUrl } from './whatsapp';

/**
 * Opens WhatsApp with a message ready to send. Without a usable number it shows
 * the content placed inside it instead. The logo of the gym is copied first, to paste it there.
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
        [title]="logo.available() ? i18n.texts().pasteLogo : i18n.texts().sendOnWhatsApp"
        (click)="open($event, url)"
        >{{ label() }}</a
      >
      @if (notCopied()) {
        <small class="error" role="alert">{{ i18n.texts().logoNotCopied }}</small>
      }
    } @else {
      <ng-content />
    }
  `,
})
export class WhatsAppLinkComponent {
  readonly i18n = inject(I18nService);
  readonly logo = inject(LogoCopyService);
  private readonly window = inject(DOCUMENT).defaultView;

  readonly phone = input.required<string>();
  readonly text = input.required<string>();
  readonly label = input.required<string>();

  readonly url = computed(() => {
    const number = whatsAppNumber(this.phone());
    return number && whatsAppUrl(number, this.text());
  });
  readonly notCopied = signal(false);

  /** WhatsApp opens after copying, because browsers copy only from the tab in front. */
  async open(event: MouseEvent, url: string): Promise<void> {
    if (!this.logo.available() || event.ctrlKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    this.notCopied.set(!(await this.logo.copy()));
    this.window?.open(url, '_blank', 'noopener,noreferrer');
  }
}
