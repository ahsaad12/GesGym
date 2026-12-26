import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/guards/auth.guard';
import { TitleKey } from './core/i18n/translated-title.strategy';

export const routes: Routes = [
  {
    path: 'login',
    title: 'signIn' satisfies TitleKey,
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'dashboard' satisfies TitleKey,
        loadComponent: () =>
          import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'reports/daily',
        title: 'dailyReport' satisfies TitleKey,
        loadComponent: () =>
          import('./reports/daily-report.component').then((m) => m.DailyReportComponent),
      },
      {
        path: 'members',
        title: 'members' satisfies TitleKey,
        loadComponent: () =>
          import('./members/member-list.component').then((m) => m.MemberListComponent),
      },
      {
        path: 'members/new',
        title: 'newMember' satisfies TitleKey,
        loadComponent: () =>
          import('./members/member-form.component').then((m) => m.MemberFormComponent),
      },
      {
        path: 'members/:id',
        title: 'member' satisfies TitleKey,
        loadComponent: () =>
          import('./members/member-detail.component').then((m) => m.MemberDetailComponent),
      },
      {
        path: 'members/:id/edit',
        title: 'editMember' satisfies TitleKey,
        loadComponent: () =>
          import('./members/member-form.component').then((m) => m.MemberFormComponent),
      },
      {
        path: 'follow-up',
        title: 'followUp' satisfies TitleKey,
        loadComponent: () =>
          import('./follow-up/follow-up.component').then((m) => m.FollowUpComponent),
      },
      {
        path: 'plans',
        title: 'plans' satisfies TitleKey,
        loadComponent: () => import('./plans/plans.component').then((m) => m.PlansComponent),
      },
      {
        path: 'account',
        title: 'account' satisfies TitleKey,
        loadComponent: () => import('./account/account.component').then((m) => m.AccountComponent),
      },
      {
        path: 'payments',
        title: 'payments' satisfies TitleKey,
        loadComponent: () =>
          import('./payments/payments.component').then((m) => m.PaymentsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
