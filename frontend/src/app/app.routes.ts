import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { authGuard, guestGuard, ownPasswordGuard, roleGuard } from '@core/auth/auth.guard';
import { AuthStore } from '@core/auth/auth.store';
import { TitleKey } from '@core/i18n/translated-title.strategy';

export const routes: Routes = [
  {
    path: 'login',
    title: 'signIn' satisfies TitleKey,
    canActivate: [guestGuard],
    loadComponent: () => import('@core/auth/pages/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [ownPasswordGuard],
    loadComponent: () => import('@core/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: '',
        redirectTo: () => inject(AuthStore).home(),
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.dashboardRoutes),
      },
      {
        path: 'members',
        canActivate: [roleGuard('admin', 'coach')],
        loadChildren: () =>
          import('./features/members/members.routes').then((m) => m.membersRoutes),
      },
      {
        path: 'follow-up',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/follow-up/follow-up.routes').then((m) => m.followUpRoutes),
      },
      {
        path: 'plans',
        canActivate: [roleGuard('admin')],
        loadChildren: () => import('./features/plans/plans.routes').then((m) => m.plansRoutes),
      },
      {
        path: 'payments',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/payments/payments.routes').then((m) => m.paymentsRoutes),
      },
      {
        path: 'reports',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/reports/reports.routes').then((m) => m.reportsRoutes),
      },
      {
        path: 'subscriptions',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/subscriptions/subscriptions.routes').then(
            (m) => m.subscriptionsRoutes,
          ),
      },
      {
        path: 'private-classes',
        canActivate: [roleGuard('admin', 'coach')],
        loadChildren: () =>
          import('./features/private-classes/private-classes.routes').then(
            (m) => m.privateClassesRoutes,
          ),
      },
      {
        path: 'users',
        canActivate: [roleGuard('admin')],
        loadChildren: () => import('./features/users/users.routes').then((m) => m.usersRoutes),
      },
      {
        path: 'settings',
        canActivate: [roleGuard('admin')],
        loadChildren: () =>
          import('./features/settings/settings.routes').then((m) => m.settingsRoutes),
      },
      {
        path: 'membership',
        canActivate: [roleGuard('client')],
        loadChildren: () =>
          import('./features/membership/membership.routes').then((m) => m.membershipRoutes),
      },
      {
        path: 'account',
        loadChildren: () =>
          import('./features/account/account.routes').then((m) => m.accountRoutes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
