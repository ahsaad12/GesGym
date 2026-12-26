import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { AuthApi } from './auth.api';
import { Credentials, HOME, User } from './auth.types';

/**
 * Tracks who is signed in. The session itself lives in an HttpOnly cookie that
 * scripts cannot read, so there is no token to store here.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly currentUser = signal<User | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');
  /** The first page for this user. */
  readonly home = computed(() => {
    const user = this.currentUser();
    return user ? HOME[user.role] : '/login';
  });

  /** Never fails: if the API is unreachable the visitor is treated as signed out. */
  restoreSession(): Observable<void> {
    return this.api.user().pipe(
      catchError(() => of(null)),
      map((user) => this.currentUser.set(user)),
    );
  }

  login(credentials: Credentials): Observable<void> {
    return this.api.login(credentials).pipe(map((user) => this.currentUser.set(user)));
  }

  logout(): Observable<unknown> {
    return this.api.logout().pipe(tap(() => this.currentUser.set(null)));
  }

  /** After the signed-in user changed their own details or password. */
  userChanged(user: User): void {
    this.currentUser.set(user);
  }

  sessionExpired(): void {
    this.currentUser.set(null);
  }
}
