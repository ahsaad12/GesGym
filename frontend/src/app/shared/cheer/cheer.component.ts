import { Component, inject } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from './cheer.service';
import { KiloComponent } from '@shared/kilo/kilo.component';

@Component({
  selector: 'app-cheer',
  imports: [KiloComponent],
  // The live region is always present, so screen readers announce the message.
  host: { role: 'status' },
  template: `
    @if (cheer.current(); as key) {
      <div>
        <app-kilo mood="proud" [plates]="4" />
        <p>{{ i18n.texts().cheers[key] }}</p>
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset-block-end: 1rem;
      inset-inline-end: 1rem;
      z-index: 1;
      pointer-events: none;
    }

    div {
      display: flex;
      align-items: center;
      gap: 1rem;
      max-width: min(24rem, calc(100vw - 2rem));
      padding: 0.75rem 1.25rem;
      border: 3px solid var(--ink);
      border-radius: 1.5rem;
      background: var(--drink);
    }

    app-kilo {
      flex: 0 0 7rem;
    }

    p {
      margin: 0;
      font: 1.3rem/1.2 var(--display);
    }

    @media (prefers-reduced-motion: no-preference) {
      div {
        animation: jump-in 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
      }
    }

    @keyframes jump-in {
      from {
        transform: translateY(120%) rotate(4deg);
      }
    }
  `,
})
export class CheerComponent {
  readonly i18n = inject(I18nService);
  readonly cheer = inject(CheerService);
}
