import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AppComponent } from '../../app.component';
import { AuthStore } from './auth.store';
import { authGuard, guestGuard, ownPasswordGuard, roleGuard } from './auth.guard';
import { HOME, User } from './auth.types';

describe('auth guards', () => {
  const isAuthenticated = signal(false);
  const user = signal<Partial<User> | null>(null);

  async function open(url: string): Promise<string> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isAuthenticated, user } },
        provideRouter([
          { path: 'login', canActivate: [guestGuard], component: AppComponent },
          {
            path: '',
            canActivate: [authGuard],
            canActivateChild: [ownPasswordGuard],
            children: [
              {
                path: '',
                pathMatch: 'full',
                redirectTo: () => HOME[user()?.role ?? 'admin'],
              },
              {
                path: 'dashboard',
                canActivate: [roleGuard('admin')],
                component: AppComponent,
              },
              {
                path: 'members',
                canActivate: [roleGuard('admin', 'coach')],
                component: AppComponent,
              },
              {
                path: 'membership',
                canActivate: [roleGuard('client')],
                component: AppComponent,
              },
              { path: 'account', component: AppComponent },
            ],
          },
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
    user.set({ role: 'admin' });
    expect(await open('/login')).toBe('/dashboard');
  });

  it('sends coaches from the pages of admins to the members', async () => {
    isAuthenticated.set(true);
    user.set({ role: 'coach' });
    expect(await open('/dashboard')).toBe('/members');
  });

  it('sends clients to their membership', async () => {
    isAuthenticated.set(true);
    user.set({ role: 'client' });
    expect(await open('/members')).toBe('/membership');
  });

  it('opens only the account page before a first password is replaced', async () => {
    isAuthenticated.set(true);
    user.set({ role: 'admin', must_change_password: true });
    expect(await open('/dashboard')).toBe('/account');
  });
});
