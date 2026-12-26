import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { AuthStore } from '../auth/auth.store';
import { I18nService } from '../i18n/i18n.service';
import { languageInterceptor } from './language.interceptor';
import { sessionInterceptor } from './session.interceptor';

describe('interceptors', () => {
  const unauthorized = { status: 401, statusText: 'Unauthorized' };
  let router: jasmine.SpyObj<Router>;
  let auth: AuthStore;
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([languageInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    auth = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    auth.restoreSession().subscribe();
    http.expectOne('/api/user').flush({ data: { id: 1 } });
  });

  it('signs out on a 401, except from the login form', () => {
    auth.login({ email: 'a@example.com', password: 'wrong' }).subscribe({ error: () => undefined });
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    http.expectOne('/api/login').flush({}, unauthorized);
    expect(router.navigate).not.toHaveBeenCalled();

    client.get('/api/members').subscribe({ error: () => undefined });
    http.expectOne('/api/members').flush({}, unauthorized);
    expect(auth.isAuthenticated()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
  });

  it('renews an old CSRF cookie once and tries again', () => {
    let saved = false;
    client.post('/api/plans', {}).subscribe(() => (saved = true));
    http.expectOne('/api/plans').flush({}, { status: 419, statusText: 'Page Expired' });
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    http.expectOne('/api/plans').flush({});
    expect(saved).toBeTrue();
  });

  it('asks for messages in the language of the page', () => {
    TestBed.inject(I18nService).language.set('ar');
    client.get('/api/plans').subscribe();
    expect(http.expectOne('/api/plans').request.headers.get('Accept-Language')).toBe('ar');
  });
});
