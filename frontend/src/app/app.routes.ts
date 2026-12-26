import { Routes } from '@angular/router';

import { authGuard, guestGuard } from '@core/auth/auth.guard';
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
    loadComponent: () => import('@core/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.dashboardRoutes),
      },
      {
        path: 'members',
        loadChildren: () => import('./features/members/members.routes').then((m) => m.membersRoutes),
      },
      {
        path: 'follow-up',
        loadChildren: () =>
          import('./features/follow-up/follow-up.routes').then((m) => m.followUpRoutes),
      },
      {
        path: 'plans',
        loadChildren: () => import('./features/plans/plans.routes').then((m) => m.plansRoutes),
      },
      {
        path: 'payments',
        loadChildren: () =>
          import('./features/payments/payments.routes').then((m) => m.paymentsRoutes),
      },
      {
        path: 'reports',
        loadChildren: () => import('./features/reports/reports.routes').then((m) => m.reportsRoutes),
      },
      {
        path: 'account',
        loadChildren: () => import('./features/account/account.routes').then((m) => m.accountRoutes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
