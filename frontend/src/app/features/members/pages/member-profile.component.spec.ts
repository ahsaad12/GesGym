import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { addDays, today } from '@shared/utils/dates';
import { MemberProfileComponent } from './member-profile.component';

describe('MemberProfileComponent', () => {
  it('shows contact details and dates, and asks for nothing about money', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    const fixture = TestBed.createComponent(MemberProfileComponent);
    fixture.componentRef.setInput('id', '7');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const subscription = {
      id: 3,
      plan_name: 'Monthly',
      starts_on: today(),
      ends_on: addDays(today(), 4),
      status: 'active',
    };
    http
      .expectOne('/api/members/7')
      .flush({
        data: { id: 7, name: 'Sara', phone: '03 1', email: null, subscriptions: [subscription] },
      });
    fixture.detectChanges();
    http.verify();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toBe('Sara');
    expect(page.querySelector('#subscriptions')!.textContent).toContain('5 days left');
    expect(page.querySelector('.row-actions, a.button')).toBeNull();
  });
});
