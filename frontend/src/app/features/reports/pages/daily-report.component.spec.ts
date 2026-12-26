import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { today } from '@shared/utils/dates';
import { DailyReportComponent } from './daily-report.component';

describe('DailyReportComponent', () => {
  const empty = {
    payments: [],
    methods: {
      cash: { USD: 0, LBP: 0 },
      card: { USD: 0, LBP: 0 },
      transfer: { USD: 0, LBP: 0 },
    },
    totals: { USD: 0, LBP: 0 },
    new_subscriptions: [],
    new_members: [],
  };

  function open(date?: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(DailyReportComponent);
    fixture.componentRef.setInput('date', date);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return { fixture, page, http: TestBed.inject(HttpTestingController) };
  }

  it('opens today and shows a rest day when nothing happened', () => {
    const { fixture, page, http } = open();
    http.expectOne(`/api/reports/daily?date=${today()}`).flush({ data: empty });
    fixture.detectChanges();
    expect(page.querySelector('app-empty-state')).not.toBeNull();
    expect(page.querySelector('table')).toBeNull();
  });

  it('totals the methods and moves to the day before', () => {
    const { fixture, page, http } = open('2026-03-01');
    const methods = { ...empty.methods, cash: { USD: 30.3, LBP: 1000000 } };
    const totals = { USD: 30.3, LBP: 1000000 };
    const new_members = [{ id: 1, name: 'Sara', phone: '1' }];
    http
      .expectOne('/api/reports/daily?date=2026-03-01')
      .flush({ data: { ...empty, methods, totals, new_members } });
    fixture.detectChanges();
    expect(page.querySelector('#methods tfoot')?.textContent).toContain('30.30\u00a0USD');
    expect(page.querySelector('#members')?.textContent).toContain('Sara');

    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    page.querySelector<HTMLButtonElement>('.inline button')!.click();
    expect(navigate).toHaveBeenCalledOnceWith([], { queryParams: { date: '2026-02-28' } });
  });
});
