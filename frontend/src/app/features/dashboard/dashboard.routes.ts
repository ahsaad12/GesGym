import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const dashboardRoutes: Routes = [
  {
    path: '',
    title: 'dashboard' satisfies TitleKey,
    loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent),
  },
];
