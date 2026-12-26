import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';

import { AuthService } from './services/auth.service';

/** Returns to the login page when the session has expired. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  // A 401 from the login form means a wrong password, not an expired session.
  if (request.url.startsWith('/api/auth/')) return next(request);

  const auth = inject(AuthService);
  const router = inject(Router);
  return next(request).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          auth.sessionExpired();
          router.navigate(['/login']);
        }
      },
    }),
  );
};
