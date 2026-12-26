import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const plansRoutes: Routes = [
  {
    path: '',
    title: 'plans' satisfies TitleKey,
    loadComponent: () => import('./pages/plans.component').then((m) => m.PlansComponent),
  },
];
