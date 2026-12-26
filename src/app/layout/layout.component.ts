import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { fromEvent, map } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../core/i18n/language-toggle.component';
import { AuthService } from '../core/services/auth.service';
import { CheerComponent } from '../shared/cheer.component';

/** Wide enough for the header to fit on one line in both languages. */
const wideScreen = matchMedia('(min-width: 72rem)');

/** Header and menu around every signed-in page. */
@Component({
  selector: 'app-layout',
  imports: [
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly error = signal<unknown>(null);
  /** Decides where the buttons are, so the Tab key follows what is on the screen. */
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
