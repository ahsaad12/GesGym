import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { User } from '../models/user';

interface SessionResponse {
  user: User | null;
}

/**
 * Tracks who is signed in. The session itself lives in an HttpOnly cookie that
 * scripts cannot read, so there is no token to store here.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentUser = signal<User | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  /** Never fails: if the API is unreachable the visitor is treated as signed out. */
  restoreSession(): Observable<void> {
    return this.http.get<SessionResponse>('/api/auth/session').pipe(
      catchError(() => of({ user: null })),
      map(({ user }) => this.currentUser.set(user)),
    );
  }

  login(email: string, password: string): Observable<void> {
    return this.http
      .post<SessionResponse>('/api/auth/login', { email, password })
      .pipe(map(({ user }) => this.currentUser.set(user)));
  }

  /** Other browsers of this user are signed out. */
  changePassword(current: string, password: string): Observable<unknown> {
    return this.http.post('/api/auth/password', {
      current_password: current,
      new_password: password,
    });
  }

  sessionExpired(): void {
    this.currentUser.set(null);
  }

  logout(): Observable<unknown> {
    return this.http
      .post<SessionResponse>('/api/auth/logout', {})
      .pipe(tap(() => this.currentUser.set(null)));
  }
}
