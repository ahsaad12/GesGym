import { Component, OnInit, inject, input, numberAttribute, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';
import { MemberService } from '../core/services/member.service';

/** Adds a member, or edits one when the route has an id. */import { CheerService } from '../shared/cheer.service';

@Component({
  selector: 'app-member-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './member-form.component.html',
})
export class MemberFormComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly cheer = inject(CheerService);
  private readonly members = inject(MemberService);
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
  readonly ready = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    const id = this.id();
    if (id === undefined) {
      this.ready.set(true);
      return;
    }
    this.members.get(id).subscribe({
      next: ({ member: { name, phone, email, birth_date, notes } }) => {
        this.form.setValue({
          name,
          phone,
          email: email ?? '',
          birth_date: birth_date ?? '',
          notes: notes ?? '',
        });
        this.ready.set(true);
      },
      error: (error: unknown) => this.error.set(this.i18n.error(error)),
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.members.save(this.form.getRawValue(), this.id()).subscribe({
      next: ({ id }) => {
        this.cheer.show('member');
        this.router.navigate(['/members', id]);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(this.i18n.error(error));
      },
    });
  }
}
