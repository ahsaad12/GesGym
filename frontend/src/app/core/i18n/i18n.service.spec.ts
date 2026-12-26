import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { ar } from './ar';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let i18n: I18nService;

  beforeEach(() => {
    localStorage.setItem('gesgym_language', 'en');
    i18n = TestBed.inject(I18nService);
    TestBed.flushEffects();
  });

  afterEach(() => {
    localStorage.removeItem('gesgym_language');
    document.documentElement.dir = 'ltr';
  });

  const failure = (error: object) => new HttpErrorResponse({ status: 422, error });

  it('switches texts, dates and direction, and remembers the choice', () => {
    expect(i18n.day('2026-12-26')).toBe('Dec 26, 2026');
    i18n.toggle();
    TestBed.flushEffects();
    expect(i18n.texts().save).toBe('حفظ');
    expect(i18n.day('2026-12-26')).toContain('كانون الأول');
    expect(document.documentElement.dir).toBe('rtl');
    expect(localStorage.getItem('gesgym_language')).toBe('ar');
  });

  it('describes days relative to today', () => {
    expect([-1, 0, 3].map((days) => i18n.relativeDay(days))).toEqual([
      'yesterday',
      'today',
      'in 3 days',
    ]);
    i18n.toggle();
    expect(i18n.relativeDay(0)).toBe('اليوم');
    expect(i18n.relativeDay(3)).toContain('3 أيام');
  });

  it('translates API errors', () => {
    const overpaid = { code: 'overpaid', params: { amount: 20.05, currency: 'USD' } };
    expect(i18n.error(failure(overpaid))).toContain('20.05\u00a0USD');
    expect(i18n.error(failure({ message: 'x', errors: { from: ['Enter a date.'] } }))).toBe('Enter a date.');
    expect(i18n.error(new HttpErrorResponse({ status: 404 }))).toBe('This record no longer exists.');
    expect(i18n.error(failure({ code: 'something_new' }))).toBe(i18n.texts().unexpected);
    expect(i18n.error(new HttpErrorResponse({ status: 0 }))).toBe(i18n.texts().unreachable);
  });

  it('uses the right Arabic plural', () => {
    const forms = [1, 2, 3, 12, 100].map((count) => ar.duration(count, 'month'));
    expect(forms).toEqual(['شهر واحد', 'شهران', '3 أشهر', '12 شهرًا', '100 شهر']);
  });
});
