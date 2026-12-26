import { Component, computed, effect, inject, input, numberAttribute, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { MemberStore } from '../member.store';

/** Adds a member, or edits one when the route has an id. */
@Component({
  selector: 'app-member-form',
  imports: [FieldErrorComponent, ReactiveFormsModule, RouterLink],
  providers: [MemberStore],
  templateUrl: './member-form.component.html',
})
export class MemberFormComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(MemberStore);
  private readonly cheer = inject(CheerService);
  private readonly router = inject(Router);

  readonly id = input(undefined, {
    transform: (value: string | undefined) =>
      value === undefined ? undefined : numberAttribute(value),
  });
  readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.maxLength(30)]],
    email: ['', Validators.email],
    birth_date: '',
    notes: ['', Validators.maxLength(1000)],
  });
  /** False while an existing member is loading, so a blank form cannot overwrite them. */
  readonly ready = computed(() => this.id() === undefined || !!this.store.member());

  constructor() {
    effect(() => {
      const id = this.id();
      if (id !== undefined) this.store.open(id);
    });
    effect(() => {
      const member = this.store.member();
      if (!member) return;
      const { name, phone, email, birth_date, notes } = member;
      untracked(() =>
        this.form.setValue({
          name,
          phone,
          email: email ?? '',
          birth_date: birth_date ?? '',
          notes: notes ?? '',
        }),
      );
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.save(this.form.getRawValue(), this.form, (id) => {
      this.cheer.show('member');
      this.router.navigate(['/members', id]);
    });
  }
}
