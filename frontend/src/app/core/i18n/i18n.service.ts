import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { Currency, formatMoney } from '../money';
import { ar } from './ar';
import { ErrorParams, en } from './en';

export type Language = 'en' | 'ar';

const STORAGE_KEY = 'gesgym_language';

const dayFormats: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
  // Lebanese month names, with the same digits as the amounts.
  ar: new Intl.DateTimeFormat('ar-LB-u-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
};

// "today", "in 3 days", "yesterday", with the right Arabic word forms.
const relativeFormats: Record<Language, Intl.RelativeTimeFormat> = {
  en: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }),
  ar: new Intl.RelativeTimeFormat('ar-LB-u-nu-latn', { numeric: 'auto' }),
};

/** The chosen language: texts, dates, API errors and page direction. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly root = inject(DOCUMENT).documentElement;

  readonly language = signal<Language>(initialLanguage());
  readonly texts = computed(() => (this.language() === 'ar' ? ar : en));

  constructor() {
    effect(() => {
      this.root.lang = this.language();
      this.root.dir = this.language() === 'ar' ? 'rtl' : 'ltr';
    });
  }

  toggle(): void {
    this.language.update((language) => (language === 'ar' ? 'en' : 'ar'));
    localStorage.setItem(STORAGE_KEY, this.language());
  }

  /** Formats a YYYY-MM-DD day. */
  day(isoDate: string): string {
    const [year, month, day] = isoDate.split('-').map(Number);
    return dayFormats[this.language()].format(new Date(year, month - 1, day));
  }

  /** Describes a day by its distance from today; negative is in the past. */
  relativeDay(days: number): string {
    return relativeFormats[this.language()].format(days, 'day');
  }

  /** Explains a failed request. */
  error(error: unknown): string {
    const texts = this.texts();
    if (!(error instanceof HttpErrorResponse) || !error.error?.error) return texts.unreachable;

    const { code, fields, params } = error.error.error as {
      code: string;
      fields?: Record<string, string>;
      params?: ErrorParams;
    };
    if (fields) {
      const names: Record<string, string> = texts.fields;
      const list = Object.keys(fields).map((field) => names[field] ?? field);
      return texts.invalidFields(list.join(this.language() === 'ar' ? '، ' : ', '));
    }
    const messages: Record<string, (params: ErrorParams) => string> = texts.errors;
    if (!messages[code]) return texts.unexpected;
    const money =
      params?.['currency'] === undefined
        ? ''
        : formatMoney(Number(params['amount']), params['currency'] as Currency);
    return messages[code]({ ...params, money });
  }
}

function initialLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'ar' || saved === 'en') return saved;
  return navigator.language.startsWith('ar') ? 'ar' : 'en';
}
