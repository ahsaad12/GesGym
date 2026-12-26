import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthStore } from '@core/auth/auth.store';
import { Role, User } from '@core/auth/auth.types';
import { I18nService } from '@core/i18n/i18n.service';
import { addDays, today } from '@shared/utils/dates';
import { PackageDetails } from '../private-classes.types';
import { PackageDetailComponent } from './package-detail.component';
import { PackageListComponent } from './package-list.component';

const item = (values: Partial<PackageDetails> = {}): PackageDetails => ({
  id: 3,
  member_id: 7,
  member_name: 'Sara',
  member_phone: '03 1',
  plan_name: 'Private',
  coach_id: 9,
  coach: 'Karim',
  starts_on: addDays(today(), -10),
  ends_on: addDays(today(), 10),
  status: 'active',
  class_count: 10,
  classes_done: 1,
  classes: [{ id: 5, held_on: addDays(today(), -2), recorded_by: 'Karim' }],
  ...values,
});

describe('private classes', () => {
  let http: HttpTestingController;

  function signIn(role: Role): void {
    TestBed.inject(AuthStore).userChanged({ id: 9, role } as User);
  }

  function openPackage(
    values: Partial<PackageDetails> = {},
  ): ComponentFixture<PackageDetailComponent> {
    const fixture = TestBed.createComponent(PackageDetailComponent);
    fixture.componentRef.setInput('id', '3');
    fixture.detectChanges();
    http.expectOne('/api/packages/3').flush({ data: item(values) });
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists clients with the classes left, and the coach for admins only', () => {
    for (const role of ['coach', 'admin'] as const) {
      signIn(role);
      const fixture = TestBed.createComponent(PackageListComponent);
      fixture.detectChanges();
      http
        .expectOne(({ url }) => url === '/api/packages')
        .flush({
          data: [item()],
          meta: { total: 1 },
          ...(role === 'admin' && { filters: { coaches: [{ id: 9, name: 'Karim' }] } }),
        });
      fixture.detectChanges();
      const page: HTMLElement = fixture.nativeElement;
      expect(page.querySelector('h1')!.textContent).toBe(
        role === 'admin' ? 'Private classes' : 'My clients',
      );
      expect(page.textContent).toContain('9 of 10');
      expect(page.querySelector('[href="/private-classes/3"]')!.textContent).toBe('Sara');
      const [state, ...others] = fixture.componentInstance.server().filters!;
      expect(state.id).toBe('state');
      expect(others.map(({ id }) => id)).toEqual(role === 'admin' ? ['coach_id'] : []);
    }
  });

  it('lets a coach record a class, but not take one back', () => {
    signIn('coach');
    const fixture = openPackage();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('#left')!.textContent).toBe('9 of 10 classes left');
    expect(page.querySelector('.danger, #change-coach')).toBeNull();
    page.querySelector<HTMLButtonElement>('#record [type=submit]')!.click();
    const request = http.expectOne('/api/packages/3/classes');
    expect(request.request.body).toEqual({ held_on: today() });
    request.flush({ data: {} });
    fixture.detectChanges();
    http.expectOne('/api/packages/3').flush({ data: item({ classes_done: 2 }) });
    fixture.detectChanges();
    expect(page.querySelector('#left')!.textContent).toBe('8 of 10 classes left');
  });

  it('suggests the last valid day of an ended package, and stops when all is done', () => {
    signIn('coach');
    const ended = openPackage({ ends_on: addDays(today(), -4), status: 'expired' });
    expect(ended.componentInstance.form.value.held_on).toBe(addDays(today(), -4));
    const done = openPackage({ classes_done: 10 });
    expect(done.nativeElement.querySelector('#record')).toBeNull();
    expect(done.nativeElement.textContent).toContain('All classes of this package are done.');
  });

  it('lets an admin delete a class and change the coach', () => {
    signIn('admin');
    const fixture = openPackage();
    http.expectOne('/api/coaches').flush({
      data: [
        { id: 9, name: 'Karim' },
        { id: 10, name: 'Maya' },
      ],
    });
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector<HTMLSelectElement>('#change-coach select')!.options.length).toBe(1);
    page.querySelector<HTMLButtonElement>('#change-coach button')!.click();
    const move = http.expectOne('/api/packages/3/coach');
    expect(move.request.body).toEqual({ coach_id: 10 });
    move.flush({ data: {} });
    fixture.detectChanges();
    http.expectOne('/api/packages/3').flush({ data: item() });
    fixture.detectChanges();
    spyOn(window, 'confirm').and.returnValue(true);
    page.querySelector<HTMLButtonElement>('#classes .danger')!.click();
    http.expectOne({ method: 'DELETE', url: '/api/private-classes/5' }).flush(null);
    fixture.detectChanges();
    http.expectOne('/api/packages/3').flush({ data: item({ classes: [], classes_done: 0 }) });
    fixture.detectChanges();
    expect(page.querySelector('#classes')).toBeNull();
  });
});
