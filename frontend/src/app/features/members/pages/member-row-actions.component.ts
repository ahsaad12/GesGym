import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import { DeleteButtonComponent } from '@shared/data-table/delete-button.component';
import { Payment, Subscription, amountDue } from '@shared/payments/payment.types';
import { ReceiptLinkComponent } from '@shared/payments/receipt-link.component';
import { formatMoney } from '@shared/utils/money';

/** What an admin can do with a subscription of a member. */
@Component({
  selector: 'app-subscription-actions',
  imports: [DeleteButtonComponent, RouterLink],
  template: `
    @let t = i18n.texts();
    <a
      class="button secondary"
      [routerLink]="['/subscriptions', subscription().id, 'edit']"
      [queryParams]="{ from: 'member' }"
      [attr.aria-label]="t.edit + ' ' + subscription().plan_name"
      >{{ t.edit }}</a
    >
    @if (isUnpaid()) {
      <button type="button" class="secondary pay" [disabled]="busy()" (click)="pay.emit()">
        {{ t.recordPayment }}
      </button>
    }
    @if (subscription().paid === 0 && !subscription().classes_done) {
      <app-delete-button
        [name]="subscription().plan_name"
        [busy]="busy()"
        (pressed)="delete.emit()"
      />
    }
  `,
})
export class SubscriptionActionsComponent {
  readonly i18n = inject(I18nService);
  readonly subscription = input.required<Subscription>();
  readonly busy = input(false);
  readonly pay = output();
  readonly delete = output();
  readonly isUnpaid = computed(() => amountDue(this.subscription()) > 0);
}

/** What an admin can do with a payment of a member. */
@Component({
  selector: 'app-payment-actions',
  imports: [DeleteButtonComponent, ReceiptLinkComponent],
  template: `
    <app-receipt-link [payment]="payment()" [label]="i18n.texts().receipt.short" />
    <app-delete-button [name]="amount()" [busy]="busy()" (pressed)="delete.emit()" />
  `,
})
export class PaymentActionsComponent {
  readonly i18n = inject(I18nService);
  readonly payment = input.required<Payment>();
  readonly busy = input(false);
  readonly delete = output();
  readonly amount = computed(() =>
    formatMoney(this.payment().paid_amount, this.payment().paid_currency),
  );
}
