import { Component, computed, inject, input } from '@angular/core';

import { BrandStore } from './brand.store';

/** The logo and name of the gym, or others to try them out. */
@Component({
  selector: 'app-brand',
  template: `
    @if (shownLogo(); as url) {
      <img [src]="url" alt="" />
    } @else {
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9.5v5M6.5 6v12M17.5 6v12M21 9.5v5M6.5 12h11" />
      </svg>
    }
    <strong [class.long]="shownName().length > 12"
      ><bdi>{{ shownName() }}</bdi></strong
    >
  `,
  styleUrl: './brand.component.scss',
})
export class BrandComponent {
  private readonly store = inject(BrandStore);

  readonly name = input<string>();
  /** Null for the dumbbell. */
  readonly logo = input<string | null>();

  readonly shownName = computed(() => this.name() ?? this.store.name());
  readonly shownLogo = computed(() => {
    const logo = this.logo();
    return logo === undefined ? this.store.logo() : logo;
  });
}
