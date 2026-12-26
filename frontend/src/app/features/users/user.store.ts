import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { debounceTime } from 'rxjs';

import { AuthStore } from '@core/auth/auth.store';
import { Action } from '@shared/api/action';
import { loader } from '@shared/api/loader';
import { showServerErrors } from '@shared/forms/server-errors';
import { UsersApi } from './users.api';
import { UserInput } from './users.types';

/** The user in the form, and the members who can still get a login. */
@Injectable()
export class UserStore {
  private readonly api = inject(UsersApi);
  private readonly auth = inject(AuthStore);
  private readonly change = new Action();
  private readonly id = signal<number | undefined>(undefined);
  private readonly loaded = loader(this.id, (id) => this.api.get(id));

  /** A member chosen on another page. */
  private readonly memberId = signal<number | undefined>(undefined);
  private readonly given = loader(this.memberId, (id) => this.api.member(id));

  readonly memberSearch = signal('');
  readonly findsMembers = signal(false);
  private readonly typed = toSignal(toObservable(this.memberSearch).pipe(debounceTime(300)), {
    initialValue: '',
  });
  private readonly found = loader(
    () => (this.findsMembers() && this.memberId() === undefined ? this.typed().trim() : undefined),
    (search) => this.api.membersWithoutLogin(search),
  );

  readonly user = this.loaded.data;
  readonly members = computed(() => {
    const given = this.given.data();
    return given ? [given] : this.found.data();
  });
  readonly isMemberGiven = computed(() => this.memberId() !== undefined);
  readonly isSelf = computed(() => this.user()?.id === this.auth.user()?.id);
  readonly busy = this.change.busy;
  readonly error = computed(
    () => this.change.error() ?? this.loaded.error() ?? this.given.error() ?? this.found.error(),
  );

  open(id: number): void {
    this.id.set(id);
  }

  giveMember(id: number): void {
    this.memberId.set(id);
  }

  save(input: UserInput, form: FormGroup, done: () => void): void {
    this.change.run(
      this.api.save(input, this.id()),
      (user) => {
        if (this.isSelf()) this.auth.userChanged(user);
        done();
      },
      (error) => showServerErrors(form, error),
    );
  }

  delete(done: () => void): void {
    this.change.run(this.api.delete(this.id()!), done);
  }
}
