import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { I18nService } from '../../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../../core/i18n/language-toggle.component';
import { AuthService } from '../../core/services/auth.service';
import { KiloComponent, KiloMood } from '../../shared/kilo.component';

@Component({
  selector: 'app-login',
  imports: [KiloComponent, LanguageToggleComponent, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  readonly loading = signal(false);
  readonly error = signal('');

  private readonly typed = toSignal(this.form.valueChanges);
  /** Typing loads Kilo's bar: up to three pairs of plates from each field. */
  readonly plates = computed(() => {
    const { email = '', password = '' } = this.typed() ?? {};
    return Math.min(3, Math.ceil(email.length / 6)) + Math.min(3, Math.ceil(password.length / 3));
  });
  readonly mood = computed<KiloMood>(() => {
    if (this.loading()) return 'lifting';
    return this.error() ? 'dropped' : 'ready';
  });

  onSubmit(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/']),
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(this.i18n.error(error));
      },
    });
  }
}
