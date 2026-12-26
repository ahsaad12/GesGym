import {
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { ROLES, Role } from '@core/auth/auth.types';
import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { fitsBcrypt, suggestPassword } from '@shared/forms/password';
import { IsolatePipe } from '@shared/utils/bidi';
import { UserStore } from '../user.store';
import { User, UserInput } from '../users.types';

function optionalNumber(value: string | undefined): number | undefined {
  return value === undefined ? undefined : numberAttribute(value);
}

/** Adds a user, or edits one when the route has an id. */
@Component({
  selector: 'app-user-form',
  imports: [FieldErrorComponent, IsolatePipe, ReactiveFormsModule, RouterLink],
  providers: [UserStore],
  templateUrl: './user-form.component.html',
})
export class UserFormComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(UserStore);
  private readonly cheer = inject(CheerService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly id = input(undefined, { transform: optionalNumber });
  /** From the page of a member who needs a login: `?member=7`. */
  readonly member = input(undefined, { transform: optionalNumber });

  readonly form = this.fb.group({
    role: this.fb.control<Role>('coach'),
    member_id: [0, Validators.min(1)],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(190)]],
    password: ['', [Validators.minLength(8), fitsBcrypt]],
    is_active: true,
  });
  private readonly role = toSignal(this.form.controls.role.valueChanges, {
    initialValue: 'coach',
  });
  readonly isClient = computed(() => this.role() === 'client');
  readonly isNew = computed(() => this.id() === undefined);
  /** False while an existing user is loading, so a blank form cannot overwrite them. */
  readonly ready = computed(() => this.isNew() || !!this.store.user());
  /** A client stays with their member, and staff never become clients. */
  readonly roles = computed(() => {
    const user = this.store.user();
    if (!user) return ROLES;
    if (user.role === 'client' || this.store.isSelf()) return [user.role];
    return ROLES.filter((role) => role !== 'client');
  });

  constructor() {
    effect(() => {
      const [id, member] = [this.id(), this.member()];
      untracked(() => {
        if (id !== undefined) return this.store.open(id);
        this.form.controls.password.addValidators(Validators.required);
        this.form.controls.password.setValue(suggestPassword());
        if (member !== undefined) {
          this.store.giveMember(member);
          this.form.controls.role.setValue('client');
        }
      });
    });
    // Only the fields on the screen count.
    effect(() => {
      const [isClient, isNew] = [this.isClient(), this.isNew()];
      untracked(() => {
        const { name, member_id } = this.form.controls;
        if (isClient) name.disable();
        else name.enable();
        if (isClient && isNew) member_id.enable();
        else member_id.disable();
        this.store.findsMembers.set(isClient && isNew);
      });
    });
    // A new search can hide the chosen member. The only match is chosen right away.
    effect(() => {
      const members = this.store.members();
      if (!members) return;
      untracked(() => {
        const { member_id } = this.form.controls;
        if (members.length === 1) this.choose(members[0].id);
        else if (!members.some(({ id }) => id === member_id.value)) member_id.setValue(0);
      });
    });
    effect(() => {
      const user = this.store.user();
      if (!user) return;
      const { name, email, role, is_active } = user;
      untracked(() => {
        this.form.patchValue({ name, email, role, is_active });
        if (this.store.isSelf()) this.form.controls.is_active.disable();
      });
    });
  }

  /** Suggests the email that the member already gave. */
  choose(memberId: number): void {
    const { member_id, email } = this.form.controls;
    member_id.setValue(memberId);
    const member = this.store.members()?.find(({ id }) => id === memberId);
    if (member && !email.dirty) email.setValue(member.email ?? '');
  }

  suggest(): void {
    this.form.controls.password.setValue(suggestPassword());
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // Leaves out the fields that are not on the screen.
    const { password, ...values } = this.form.value;
    const input = {
      ...values,
      is_active: this.form.getRawValue().is_active,
      ...(password && { password }),
    } as UserInput;
    this.store.save(input, this.form, () => {
      this.cheer.show('user');
      this.router.navigate(['/users']);
    });
  }

  delete({ name }: User): void {
    if (confirm(this.i18n.texts().confirmDelete(name))) {
      this.store.delete(() => this.router.navigate(['/users']));
    }
  }
}
