import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { AuthService } from './services/auth.service';
import { sessionInterceptor } from './session.interceptor';

describe('sessionInterceptor', () => {
  it('signs out on a 401, except from the login form', () => {
    const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const user = { id: 1, name: 'Admin', email: 'admin@example.com' };
    const unauthorized = { status: 401, statusText: 'Unauthorized' };
    auth.login(user.email, 'secret').subscribe();
    http.expectOne('/api/auth/login').flush({ user });

    auth.login(user.email, 'wrong').subscribe({ error: () => undefined });
    http.expectOne('/api/auth/login').flush({}, unauthorized);
    expect(router.navigate).not.toHaveBeenCalled();

    TestBed.inject(HttpClient).get('/api/members').subscribe({ error: () => undefined });
    http.expectOne('/api/members').flush({}, unauthorized);
    expect(auth.isAuthenticated()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
