import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { roleGuard } from '@core/auth/auth.guard';
import { AuthStore } from '@core/auth/auth.store';
import { TitleKey } from '@core/i18n/translated-title.strategy';

export const membersRoutes: Routes = [
  {
    path: '',
    title: 'members' satisfies TitleKey,
    loadComponent: () => import('./pages/member-list.component').then((m) => m.MemberListComponent),
  },
  {
    path: 'new',
    title: 'newMember' satisfies TitleKey,
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./pages/member-form.component').then((m) => m.MemberFormComponent),
  },
  {
    path: ':id',
    title: 'member' satisfies TitleKey,
    canMatch: [() => inject(AuthStore).isAdmin()],
    loadComponent: () =>
      import('./pages/member-detail.component').then((m) => m.MemberDetailComponent),
  },
  {
    path: ':id',
    title: 'member' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/member-profile.component').then((m) => m.MemberProfileComponent),
  },
  {
    path: ':id/edit',
    title: 'editMember' satisfies TitleKey,
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./pages/member-form.component').then((m) => m.MemberFormComponent),
  },
];
