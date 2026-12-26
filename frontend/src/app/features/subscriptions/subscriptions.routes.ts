import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const subscriptionsRoutes: Routes = [
  {
    path: '',
    title: 'subscriptions' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/subscription-list.component').then((m) => m.SubscriptionListComponent),
  },
  {
    path: ':id/edit',
    title: 'editSubscription' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/subscription-form.component').then((m) => m.SubscriptionFormComponent),
  },
];
