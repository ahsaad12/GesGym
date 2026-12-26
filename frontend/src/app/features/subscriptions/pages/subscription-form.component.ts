import {
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { CheerService } from '@shared/cheer/cheer.service';
import { FieldErrorComponent } from '@shared/forms/field-error.component';
import { PrivateClassesComponent } from '@shared/members/private-classes.component';
import { MoneyPipe, formatMoney } from '@shared/utils/money';
import { SubscriptionStore } from '../subscription.store';

/** Changes the dates and price of a subscription. */
@Component({
  selector: 'app-subscription-form',
  imports: [
    FieldErrorComponent,
    MoneyPipe,
    PrivateClassesComponent,
    ReactiveFormsModule,
    RouterLink,
  ],
  providers: [SubscriptionStore],
  templateUrl: './subscription-form.component.html',
})
export class SubscriptionFormComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(SubscriptionStore);
  private readonly cheer = inject(CheerService);
  private readonly router = inject(Router);

  readonly id = input.required({ transform: numberAttribute });
  /** Where it was opened and returns to: "member" for their page, "members" for the list. */
  readonly from = input<string>();

  readonly form = inject(NonNullableFormBuilder).group({
    starts_on: ['', Validators.required],
    ends_on: ['', Validators.required],
    price: [0, Validators.required],
  });
  readonly back = computed(() => {
    const subscription = this.store.subscription();
    if (this.from() === 'members') return ['/members'];
    return this.from() === 'member' && subscription
      ? ['/members', subscription.member_id]
      : ['/subscriptions'];
  });
  readonly priceMessage = computed(() => {
    const { paid = 0, currency = 'USD' } = this.store.subscription() ?? {};
    return this.i18n.texts().priceTooLow(formatMoney(paid, currency));
  });

  constructor() {
    effect(() => this.store.open(this.id()));
    effect(() => {
      const subscription = this.store.subscription();
      if (!subscription) return;
      const { starts_on, ends_on, price, paid } = subscription;
      untracked(() => {
        this.form.controls.price.addValidators(Validators.min(paid));
        this.form.reset({ starts_on, ends_on, price });
      });
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.save(this.form.getRawValue(), this.form, () => {
      this.cheer.show('subscriptionChange');
      this.router.navigate(this.back());
    });
  }
}
