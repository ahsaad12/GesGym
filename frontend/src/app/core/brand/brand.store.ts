import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

import { BrandApi } from './brand.api';
import { Brand } from './brand.types';

const DEFAULT: Brand = { name: 'GesGym', logo_url: null };

/** The name and logo of the gym, which admins choose on the settings page. */
@Injectable({ providedIn: 'root' })
export class BrandStore {
  private readonly api = inject(BrandApi);
  private readonly brand = signal(DEFAULT);

  readonly name = computed(() => this.brand().name);
  readonly logo = computed(() => this.brand().logo_url);

  constructor() {
    // The icon of the browser tab.
    const icon = inject(DOCUMENT).querySelector<HTMLLinkElement>('link[rel=icon]');
    effect(() => icon?.setAttribute('href', this.logo() ?? 'favicon.ico'));
  }

  /** Never fails: without an answer the app shows its own name. */
  load(): Observable<void> {
    return this.api.get().pipe(
      catchError(() => of(DEFAULT)),
      map((brand) => this.brand.set(brand)),
    );
  }

  /** After an admin changed it. */
  changed(brand: Brand): void {
    this.brand.set(brand);
  }
}
