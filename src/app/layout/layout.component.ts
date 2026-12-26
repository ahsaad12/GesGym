import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/services/auth.service';

/** Header and menu around every signed-in page. */
@Component({
  selector: 'app-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly error = signal('');

  logout(): void {
    this.error.set('');
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });
  }
}
