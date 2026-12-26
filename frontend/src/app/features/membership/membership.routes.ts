import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const membershipRoutes: Routes = [
  {
    path: '',
    title: 'membership' satisfies TitleKey,
    loadComponent: () => import('./pages/membership.component').then((m) => m.MembershipComponent),
  },
];
