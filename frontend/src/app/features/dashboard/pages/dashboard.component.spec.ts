import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { DashboardComponent } from './dashboard.component';
import { roundUp } from './income-chart.component';

describe('DashboardComponent', () => {
  function open(days: object[], backup: object = { last_day: '2026-12-26', is_old: false }) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/dashboard')
      .flush({ data: {
        today: '2026-12-26',
        backup,
        received_today: { USD: 60, LBP: 0 },
        received_month: { USD: 60, LBP: 0 },
        days,
        members: { total: 5, active: 3, new_this_month: 1 },
        ending_soon: 2,
        unpaid: { members: 1, balance: { USD: 0, LBP: 2000000 } },
      } });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the figures and one chart per currency that has income', () => {
    const page = open([
      { day: '2026-12-25', USD: 0, LBP: 0 },
      { day: '2026-12-26', USD: 60, LBP: 0 },
    ]);
    expect(page.querySelector('#today')?.textContent).toContain('60.00\u00a0USD');
    expect(page.querySelector('#owed')?.textContent).toContain('2,000,000\u00a0LBP');
    expect(page.querySelectorAll('app-income-chart').length).toBe(1);

    const bars = page.querySelectorAll<HTMLElement>('.bar');
    // The axis ends at 100, the next round number.
    expect([...bars].map((bar) => bar.style.height)).toEqual(['0%', '60%']);
    expect(page.querySelectorAll('.bars a')[1].getAttribute('href')).toBe(
      '/reports/daily?date=2026-12-26',
    );
  });

  it('shows no chart without income', () => {
    const page = open([{ day: '2026-12-26', USD: 0, LBP: 0 }]);
    expect(page.querySelector('app-income-chart')).toBeNull();
    expect(page.querySelector('app-empty-state')).not.toBeNull();
  });

  it('warns when backups have stopped', () => {
    expect(open([]).querySelector('#backup.error')).toBeNull();
    TestBed.resetTestingModule();
    const page = open([], { last_day: null, is_old: true });
    expect(page.querySelector('#backup.error')).not.toBeNull();
  });

  it('rounds the axis up', () => {
    expect([1, 12, 20, 60, 2685000].map(roundUp)).toEqual([1, 20, 20, 100, 5000000]);
  });
});
