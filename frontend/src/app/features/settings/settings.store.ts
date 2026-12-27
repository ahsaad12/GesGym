import { Injectable, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { BrandStore } from '@core/brand/brand.store';
import { Action } from '@shared/api/action';
import { showServerErrors } from '@shared/forms/server-errors';
import { SettingsApi } from './settings.api';
import { SettingsInput } from './settings.types';

/** The change of the name and logo, which the whole app shows at once. */
@Injectable()
export class SettingsStore {
  private readonly api = inject(SettingsApi);
  private readonly brand = inject(BrandStore);
  private readonly change = new Action();

  readonly name = this.brand.name;
  readonly logo = this.brand.logo;
  readonly busy = this.change.busy;
  readonly error = this.change.error;

  save(input: SettingsInput, form: FormGroup, done: () => void): void {
    this.change.run(
      this.api.save(input),
      (brand) => {
        this.brand.changed(brand);
        done();
      },
      (error) => showServerErrors(form, error),
    );
  }
}
