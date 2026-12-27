import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { BrandComponent } from '@core/brand/brand.component';
import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { SettingsStore } from '../settings.store';
import { LOGO_MAX_BYTES, LOGO_TYPES, NAME_MAX_LENGTH } from '../settings.types';

/** Where an admin gives the app the name and logo of the gym. */
@Component({
  selector: 'app-settings',
  imports: [BrandComponent, FieldErrorComponent, ReactiveFormsModule],
  providers: [SettingsStore],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(SettingsStore);
  private readonly cheer = inject(CheerService);

  readonly fileTypes = LOGO_TYPES.join();
  readonly form = inject(NonNullableFormBuilder).group({
    name: [
      this.store.name(),
      [Validators.required, Validators.pattern(/\S/), Validators.maxLength(NAME_MAX_LENGTH)],
    ],
    logo: new FormControl<File | null>(null),
  });

  private readonly typedName = toSignal(this.form.controls.name.valueChanges, {
    initialValue: this.form.controls.name.value,
  });
  /** The address of a chosen file, null once the logo is removed, or undefined without a change. */
  private readonly newLogo = signal<string | null | undefined>(undefined);

  /** The last file was not usable. Nothing changed, so the name can still be saved. */
  readonly refused = signal(false);

  readonly shownName = computed(() => this.typedName().trim() || this.store.name());
  readonly shownLogo = computed(() => {
    const logo = this.newLogo();
    return logo === undefined ? this.store.logo() : logo;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.showLogo(undefined));
  }

  choose(picker: HTMLInputElement): void {
    const file = picker.files?.[0];
    // The same file can be chosen again after it was removed.
    picker.value = '';
    if (!file) return;
    this.refused.set(!LOGO_TYPES.includes(file.type) || file.size > LOGO_MAX_BYTES);
    if (this.refused()) return;
    this.form.controls.logo.setValue(file);
    this.showLogo(URL.createObjectURL(file));
  }

  removeLogo(): void {
    this.refused.set(false);
    this.form.controls.logo.reset();
    this.showLogo(null);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const input = { ...this.form.getRawValue(), removeLogo: this.newLogo() === null };
    this.store.save(input, this.form, () => {
      this.form.reset({ name: this.store.name(), logo: null });
      this.showLogo(undefined);
      this.refused.set(false);
      this.cheer.show('settings');
    });
  }

  private showLogo(logo: string | null | undefined): void {
    const before = this.newLogo();
    if (before) URL.revokeObjectURL(before);
    this.newLogo.set(logo);
  }
}
