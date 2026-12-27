import { Routes } from '@angular/router';

import { TitleKey } from '@core/i18n/translated-title.strategy';

export const settingsRoutes: Routes = [
  {
    path: '',
    title: 'settings' satisfies TitleKey,
    loadComponent: () => import('./pages/settings.component').then((m) => m.SettingsComponent),
  },
];
