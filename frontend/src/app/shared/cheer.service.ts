import { Injectable, signal } from '@angular/core';

import { Texts } from '../core/i18n/en';

export type CheerKey = keyof Texts['cheers'];

const VISIBLE_MS = 3200;

/** Celebrates a saved change for a few seconds, even across a page change. */
@Injectable({ providedIn: 'root' })
export class CheerService {
  private readonly key = signal<CheerKey | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  readonly current = this.key.asReadonly();

  show(key: CheerKey): void {
    clearTimeout(this.timer);
    this.key.set(key);
    this.timer = setTimeout(() => this.key.set(null), VISIBLE_MS);
  }
}
