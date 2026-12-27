import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { FollowUpComponent } from './follow-up.component';

describe('FollowUpComponent', () => {
  it('shows each list and reloads when the period changes', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(FollowUpComponent);
    const http = TestBed.inject(HttpTestingController);
    const page: HTMLElement = fixture.nativeElement;
    const sara = { id: 7, name: 'Sara', phone: '03 123' };
    fixture.detectChanges();
    http.expectOne('/api/follow-up?days=7').flush({
      data: {
        expiring: [{ ...sara, ends_on: '2026-12-29', days_left: 3 }],
        expired: [],
        unpaid: [{ ...sara, since: '2026-12-01', balance: { USD: 5, LBP: 0 } }],
      },
    });
    fixture.detectChanges();
    expect(page.querySelector('#expiring')?.textContent).toContain('Sara');
    expect(page.querySelector('#expired')).toBeNull();
    expect(page.querySelector('#renew-note')).not.toBeNull();
    expect(page.querySelector('#expiring .renew')?.getAttribute('href')).toBe('/members/7');
    expect(page.querySelector('#unpaid')?.textContent).toContain('5.00\u00a0USD');

    const days = page.querySelector<HTMLSelectElement>('#days')!;
    days.value = '30';
    days.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    http.expectOne('/api/follow-up?days=30').flush({ data: { expiring: [], expired: [], unpaid: [] } });
    fixture.detectChanges();
    expect(page.querySelector('table')).toBeNull();
    expect(page.querySelector('#renew-note')).toBeNull();
  });

  it('reloads when the person comes back to the page', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(FollowUpComponent);
    const http = TestBed.inject(HttpTestingController);
    const sara = { id: 7, name: 'Sara', phone: '03 123', since: '2026-12-01' };
    const comeBack = () => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
    };
    const answer = (unpaid: unknown[]) => {
      http.expectOne('/api/follow-up?days=7').flush({ data: { expiring: [], expired: [], unpaid } });
      fixture.detectChanges();
    };
    fixture.detectChanges();
    answer([{ ...sara, balance: { USD: 5, LBP: 0 } }]);

    comeBack();
    expect(fixture.nativeElement.querySelector('#unpaid')).not.toBeNull();
    answer([]);
    expect(fixture.nativeElement.querySelector('#unpaid')).toBeNull();

    fixture.destroy();
    comeBack();
    http.verify();
  });

  it('writes a reminder for each kind of list', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(FollowUpComponent);
    const i18n = TestBed.inject(I18nService);
    i18n.language.set('en');
    const sara = { id: 7, name: 'Sara', phone: '03 123 456' };
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/follow-up?days=7')
      .flush({ data: {
        expiring: [{ ...sara, ends_on: '2026-12-29', days_left: 3 }],
        expired: [{ ...sara, ends_on: '2026-12-20', days_left: -6 }],
        unpaid: [
          { ...sara, since: '2026-12-01', balance: { USD: 5, LBP: 1000 } },
          { ...sara, id: 8, phone: 'none', since: '2026-12-01', balance: { USD: 5, LBP: 0 } },
        ],
      } });
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const reminder = (list: string) => {
      const link = page.querySelector<HTMLAnchorElement>(`#${list} app-reminder-link a.button`)!;
      const url = new URL(link.href);
      expect(url.pathname).toBe('/9613123456');
      return url.searchParams.get('text')!.replace(/[\u2066-\u2069]/g, '');
    };

    expect(reminder('expiring')).toContain('Hello Sara, the last day of your GesGym membership is Dec 29, 2026.');
    expect(reminder('expired')).toContain('ended on Dec 20, 2026.');
    expect(reminder('unpaid')).toContain('balance is 5.00\u00a0USD + 1,000\u00a0LBP.');
    const unusable = page.querySelectorAll('#unpaid app-reminder-link')[1];
    expect(unusable.querySelector('a.button')).toBeNull();
    expect(unusable.querySelector('a')?.getAttribute('href')).toBe('/members/8/edit');

    i18n.language.set('ar');
    fixture.detectChanges();
    expect(reminder('expiring')).toContain('مرحبًا Sara، آخر يوم في عضويتك في GesGym هو 29 كانون الأول 2026.');
  });
});
