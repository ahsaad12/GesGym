import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const paymentsRoutes: Routes = [
  {
    path: '',
    title: 'payments' satisfies TitleKey,
    loadComponent: () => import('./pages/payments.component').then((m) => m.PaymentsComponent),
  },
];
