import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const privateClassesRoutes: Routes = [
  {
    path: '',
    title: 'privateClasses' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/package-list.component').then((m) => m.PackageListComponent),
  },
  {
    path: ':id',
    title: 'privateClasses' satisfies TitleKey,
    loadComponent: () =>
      import('./pages/package-detail.component').then((m) => m.PackageDetailComponent),
  },
];
