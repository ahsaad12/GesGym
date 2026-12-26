import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AppComponent } from '../../app.component';
import { AuthService } from '../services/auth.service';
import { authGuard, guestGuard } from './auth.guard';

describe('auth guards', () => {
  const isAuthenticated = signal(false);

  async function open(url: string): Promise<string> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated } },
        provideRouter([
          { path: 'login', canActivate: [guestGuard], component: AppComponent },
          { path: '', canActivate: [authGuard], component: AppComponent },
        ]),
      ],
    });
  });

  it('sends visitors to login', async () => {
    isAuthenticated.set(false);
    expect(await open('/')).toBe('/login');
  });

  it('sends signed-in users to the app', async () => {
    isAuthenticated.set(true);
    expect(await open('/login')).toBe('/');
  });
});
