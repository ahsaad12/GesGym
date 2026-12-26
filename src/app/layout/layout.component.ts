import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../core/i18n/language-toggle.component';
import { AuthService } from '../core/services/auth.service';
import { CheerComponent } from '../shared/cheer.component';

/** Header and menu around every signed-in page. */
@Component({
  selector: 'app-layout',
  imports: [CheerComponent, LanguageToggleComponent, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly error = signal('');

  logout(): void {
    this.error.set('');
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: (error: unknown) => this.error.set(this.i18n.error(error)),
    });
  }
}
