import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpXsrfTokenExtractor } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, tap, throwError } from 'rxjs';

import { AuthStore } from '../auth/auth.store';

/** A 401 from these means a wrong password or a new visitor, not an expired session. */
const PUBLIC = ['/api/login', '/api/user', '/sanctum/csrf-cookie'];

/** Renews an old CSRF cookie, and returns to the login page when the session has expired. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const http = inject(HttpClient);
  const token = inject(HttpXsrfTokenExtractor);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 419) {
        return throwError(() => error);
      }
      // The cookie ends together with the session. One retry shows which of the two it was.
      return http.get('/sanctum/csrf-cookie').pipe(
        switchMap(() =>
          next(request.clone({ setHeaders: { 'X-XSRF-TOKEN': token.getToken() ?? '' } })),
        ),
      );
    }),
    tap({
      error: (error: unknown) => {
        const expired = error instanceof HttpErrorResponse && error.status === 401;
        if (expired && !PUBLIC.includes(request.url)) {
          auth.sessionExpired();
          router.navigate(['/login']);
        }
      },
    }),
  );
};
