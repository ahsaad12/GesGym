import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';

import { AuthStore } from '@core/auth/auth.store';
import { BrandStore } from '@core/brand/brand.store';
import { TranslatedTitleStrategy } from '@core/i18n/translated-title.strategy';
import { languageInterceptor } from '@core/interceptors/language.interceptor';
import { sessionInterceptor } from '@core/interceptors/session.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([languageInterceptor, sessionInterceptor])),
    // Runs before the first navigation, so guards already know who is signed in.
    provideAppInitializer(() => inject(AuthStore).restoreSession()),
    // Before the first page, so it does not show another name for a moment.
    provideAppInitializer(() => inject(BrandStore).load()),
    provideRouter(routes, withComponentInputBinding()),
    { provide: TitleStrategy, useClass: TranslatedTitleStrategy },
  ],
};
