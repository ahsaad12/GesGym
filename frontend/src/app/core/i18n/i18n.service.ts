import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { ApiError } from '@shared/api/api.types';
import { Currency, formatMoney } from '@shared/utils/money';
import { ar } from './ar';
import { ErrorParams, en } from './en';

export type Language = 'en' | 'ar';

const STORAGE_KEY = 'gesgym_language';

/** For answers without a code of their own. */
const CODES: Record<number, string> = {
  401: 'sign_in_required',
  403: 'not_allowed',
  404: 'not_found',
};

const dayFormats: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
  // Lebanese month names, with the same digits as the amounts.
  ar: new Intl.DateTimeFormat('ar-LB-u-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
};

const monthFormats: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }),
  ar: new Intl.DateTimeFormat('ar-LB-u-nu-latn', { month: 'long', year: 'numeric' }),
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

  /** Formats a YYYY-MM month. */
  month(isoMonth: string): string {
    const [year, month] = isoMonth.split('-').map(Number);
    return monthFormats[this.language()].format(new Date(year, month - 1));
  }

  /** Describes a day by its distance from today; negative is in the past. */
  relativeDay(days: number): string {
    return relativeFormats[this.language()].format(days, 'day');
  }

  /** Explains a failed request. */
  error(error: unknown): string {
    const texts = this.texts();
    // 502 and 504 come from the web server when it cannot reach the API.
    if (!(error instanceof HttpErrorResponse) || [0, 502, 503, 504].includes(error.status)) {
      return texts.unreachable;
    }

    const { code = CODES[error.status], params, errors } = (error.error ?? {}) as Partial<ApiError>;
    // Laravel wrote these in the language of the page.
    if (errors) return Object.values(errors).flat().join(' ');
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
