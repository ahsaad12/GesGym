import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const reportsRoutes: Routes = [
  {
    path: 'daily',
    title: 'dailyReport' satisfies TitleKey,
    loadComponent: () => import('./pages/daily-report.component').then((m) => m.DailyReportComponent),
  },
];
