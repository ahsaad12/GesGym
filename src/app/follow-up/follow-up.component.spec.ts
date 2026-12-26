import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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
    http.expectOne('/api/follow-up?days=7').flush({
      expiring: [{ ...sara, ends_on: '2026-12-29', days_left: 3 }],
      expired: [],
      unpaid: [{ ...sara, since: '2026-12-01', balance: { USD: 5, LBP: 0 } }],
    });
    fixture.detectChanges();
    expect(page.querySelector('#expiring')?.textContent).toContain('Sara');
    expect(page.querySelector('#expired')).toBeNull();
    expect(page.querySelector('#unpaid')?.textContent).toContain('5.00\u00a0USD');

    const days = page.querySelector<HTMLSelectElement>('#days')!;
    days.value = '30';
    days.dispatchEvent(new Event('change'));
    http.expectOne('/api/follow-up?days=30').flush({ expiring: [], expired: [], unpaid: [] });
    fixture.detectChanges();
    expect(page.querySelector('table')).toBeNull();
  });
});
