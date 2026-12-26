import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const accountRoutes: Routes = [
  {
    path: '',
    title: 'account' satisfies TitleKey,
    loadComponent: () => import('./pages/account.component').then((m) => m.AccountComponent),
  },
];
