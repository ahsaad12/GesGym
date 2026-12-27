import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

import { BrandStore } from '../brand/brand.store';
import { Texts } from './en';
import { I18nService } from './i18n.service';

export type TitleKey = keyof Texts['titles'];

/** Treats route titles as keys of `titles`, and follows changes of the language and the gym's name. */
@Injectable()
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly key = signal<TitleKey | undefined>(undefined);

  constructor() {
    super();
    const i18n = inject(I18nService);
    const brand = inject(BrandStore);
    const title = inject(Title);
    effect(() => {
      const key = this.key();
      title.setTitle(key ? `${i18n.texts().titles[key]} | ${brand.name()}` : brand.name());
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.key.set(this.buildTitle(snapshot) as TitleKey | undefined);
  }
}
