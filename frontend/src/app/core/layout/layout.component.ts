import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { fromEvent, map } from 'rxjs';

import { BrandComponent } from '@core/brand/brand.component';
import { I18nService } from '@core/i18n/i18n.service';
import { LanguageToggleComponent } from '@core/i18n/language-toggle.component';
import { TitleKey } from '@core/i18n/translated-title.strategy';
import { AuthStore } from '@core/auth/auth.store';
import { Role } from '@core/auth/auth.types';
import { CheerComponent } from '@shared/cheer/cheer.component';

/** Room for the menu beside the page. The same width as in layout.component.scss. */
const wideScreen = matchMedia('(min-width: 64rem)');

const privateClassesIcon =
  'M8 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20v-2a5.5 5.5 0 0 1 11 0v2M14 12.5l2.5 2.5 5-6';

type MenuGroup = 'people' | 'money' | 'settings';

interface MenuLink {
  path: string;
  title: TitleKey;
  icon: string;
  /** Pages without a group come first. */
  group?: MenuGroup;
  roles?: Role[];
}

const groups: (MenuGroup | undefined)[] = [undefined, 'people', 'money', 'settings'];

/** The pages in the menu, for admins when no roles are given. Each icon is a 24 by 24 drawing. */
const links: MenuLink[] = [
  {
    path: '/dashboard',
    title: 'dashboard',
    icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  },
  {
    path: '/members',
    title: 'members',
    group: 'people',
    roles: ['admin', 'coach'],
    icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6',
  },
  {
    path: '/subscriptions',
    title: 'subscriptions',
    group: 'people',
    icon: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 15l2.5 2 5-4',
  },
  {
    path: '/private-classes',
    title: 'privateClasses',
    group: 'people',
    icon: privateClassesIcon,
  },
  {
    path: '/private-classes',
    title: 'myClients',
    group: 'people',
    roles: ['coach'],
    icon: privateClassesIcon,
  },
  {
    path: '/follow-up',
    title: 'followUp',
    group: 'people',
    icon: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  },
  {
    path: '/plans',
    title: 'plans',
    group: 'settings',
    icon: 'M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11',
  },
  {
    path: '/payments',
    title: 'payments',
    group: 'money',
    icon: 'M3 6h18v12H3zM3 10h18M7 14.5h3',
  },
  {
    path: '/reports/daily',
    title: 'dailyReport',
    group: 'money',
    icon: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h6',
  },
  {
    path: '/users',
    title: 'users',
    group: 'settings',
    icon: 'M14.5 10a5 5 0 1 0-4.6 4.6L12 17h2.5v2.5H17V22h5v-4zM8 8h.01',
  },
  {
    path: '/settings',
    title: 'settings',
    group: 'settings',
    icon: 'M3.5 12.5v-9h9l8 8-9 9zM8 8h.01',
  },
  {
    path: '/membership',
    title: 'membership',
    roles: ['client'],
    icon: 'M3 5h18v14H3zM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3 3 0 0 1 6 0M15 10h3M15 14h3',
  },
  {
    path: '/account',
    title: 'account',
    group: 'settings',
    roles: ['admin', 'coach', 'client'],
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
  },
];

/** The menu around every signed-in page. */
@Component({
  selector: 'app-layout',
  imports: [
    BrandComponent,
    CheerComponent,
    LanguageToggleComponent,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly links = computed(() => {
    const user = this.auth.user();
    if (!user) return [];
    // Nothing else opens before they have chosen their own password.
    if (user.must_change_password) return links.filter(({ path }) => path === '/account');
    return links.filter(({ roles = ['admin'] }) => roles.includes(user.role));
  });
  /** The links divided into parts. A short menu is clear without headings. */
  readonly parts = computed(() => {
    const parts = groups
      .map((group) => ({ group, links: this.links().filter((link) => link.group === group) }))
      .filter(({ links }) => links.length);
    return parts.length > 2 ? parts : parts.map(({ links }) => ({ group: undefined, links }));
  });
  readonly error = signal<unknown>(null);
  /** Beside the page, or in a drawer behind a button. */
  readonly wide = toSignal(fromEvent(wideScreen, 'change').pipe(map(() => wideScreen.matches)), {
    initialValue: wideScreen.matches,
  });

  logout(): void {
    this.error.set(null);
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: (error: unknown) => this.error.set(error),
    });
  }
}
