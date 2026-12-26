import { Component, input } from '@angular/core';

import { KiloComponent, KiloMood } from './kilo.component';

/** Kilo's reaction to a list with nothing in it. */
@Component({
  selector: 'app-empty-state',
  imports: [KiloComponent],
  template: `
    <app-kilo [mood]="mood()" />
    <p>
      <strong>{{ title() }}</strong>
      {{ hint() }}
    </p>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 2rem;
      padding: 1rem 0;
    }

    app-kilo {
      width: 13rem;
    }

    p {
      max-width: 22rem;
      margin: 0;
    }

    strong {
      display: block;
      font: 1.6rem/1.2 var(--display);
    }
  `,
})
export class EmptyStateComponent {
  readonly mood = input<KiloMood>('asleep');
  readonly title = input.required<string>();
  readonly hint = input('');
}
