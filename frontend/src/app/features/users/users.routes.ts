import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const usersRoutes: Routes = [
  {
    path: '',
    title: 'users' satisfies TitleKey,
    loadComponent: () => import('./pages/user-list.component').then((m) => m.UserListComponent),
  },
  {
    path: 'new',
    title: 'newUser' satisfies TitleKey,
    loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent),
  },
  {
    path: ':id/edit',
    title: 'editUser' satisfies TitleKey,
    loadComponent: () => import('./pages/user-form.component').then((m) => m.UserFormComponent),
  },
];
