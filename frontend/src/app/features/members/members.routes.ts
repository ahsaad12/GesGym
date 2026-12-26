import { Routes } from '@angular/router';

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
    loadComponent: () => import('./pages/member-form.component').then((m) => m.MemberFormComponent),
  },
  {
    path: ':id',
    title: 'member' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/member-detail.component').then((m) => m.MemberDetailComponent),
  },
  {
    path: ':id/edit',
    title: 'editMember' satisfies TitleKey,
    loadComponent: () => import('./pages/member-form.component').then((m) => m.MemberFormComponent),
  },
];
