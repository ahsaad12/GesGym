import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';

import { AuthStore } from './auth.store';
import { Role } from './auth.types';

/** Only signed-in users; everyone else goes to the login page. */
export const authGuard: CanActivateFn = () =>
  inject(AuthStore).isAuthenticated() || inject(Router).createUrlTree(['/login']);

/** Only visitors; signed-in users go to the app. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthStore).isAuthenticated() || inject(Router).createUrlTree(['/']);

/** Keeps users on the account page until they have chosen their own password. */
export const ownPasswordGuard: CanActivateChildFn = (_, { url }) =>
  !inject(AuthStore).user()?.must_change_password ||
  url === '/account' ||
  inject(Router).createUrlTree(['/account']);

/** Only these roles; others go to their own first page. The API checks this again. */
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  () => {
    const user = inject(AuthStore).user();
    return (
      (!!user && roles.includes(user.role)) ||
      inject(Router).createUrlTree(['/'])
    );
  };
