import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthStore } from './auth.store';

const user = { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' };

describe('AuthStore', () => {
  let store: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets a CSRF cookie before signing in, and signs out', () => {
    store.login({ email: user.email, password: 'secret' }).subscribe();
    http.expectNone('/api/login');
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    http.expectOne('/api/login').flush({ data: user });
    expect(store.user()).toEqual(user as never);

    store.logout().subscribe();
    http.expectOne('/api/logout').flush(null);
    expect(store.isAuthenticated()).toBeFalse();
  });

  it('restores an existing session', () => {
    store.restoreSession().subscribe();
    http.expectOne('/api/user').flush({ data: user });
    expect(store.isAuthenticated()).toBeTrue();
  });

  it('starts signed out without a session or when the API is unreachable', () => {
    let completed = 0;
    store.restoreSession().subscribe({ complete: () => completed++ });
    http.expectOne('/api/user').flush({}, { status: 401, statusText: 'Unauthorized' });
    store.restoreSession().subscribe({ complete: () => completed++ });
    http.expectOne('/api/user').error(new ProgressEvent('error'));
    expect(completed).toBe(2);
    expect(store.isAuthenticated()).toBeFalse();
  });
});
