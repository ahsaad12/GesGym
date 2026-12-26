import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth.service';

const user = { id: 1, name: 'Admin', email: 'admin@example.com' };

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('signs in and out', () => {
    service.login(user.email, 'secret').subscribe();
    http.expectOne('/api/auth/login').flush({ user });
    expect(service.user()).toEqual(user);

    service.logout().subscribe();
    http.expectOne('/api/auth/logout').flush({ user: null });
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('restores an existing session', () => {
    service.restoreSession().subscribe();
    http.expectOne('/api/auth/session').flush({ user });
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('starts signed out when the API is unreachable', () => {
    let completed = false;
    service.restoreSession().subscribe({ complete: () => (completed = true) });
    http.expectOne('/api/auth/session').error(new ProgressEvent('error'));
    expect(completed).toBeTrue();
    expect(service.isAuthenticated()).toBeFalse();
  });
});
