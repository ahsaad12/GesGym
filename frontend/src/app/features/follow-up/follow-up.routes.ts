import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const followUpRoutes: Routes = [
  {
    path: '',
    title: 'followUp' satisfies TitleKey,
    loadComponent: () => import('./pages/follow-up.component').then((m) => m.FollowUpComponent),
  },
];
