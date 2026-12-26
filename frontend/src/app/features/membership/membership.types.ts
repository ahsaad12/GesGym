import { Payment, Subscription } from '@shared/payments/payment.types';

export type OwnPayment = Pick<
  Payment,
  | 'id'
  | 'plan_name'
  | 'amount'
  | 'currency'
  | 'paid_amount'
  | 'paid_currency'
  | 'exchange_rate'
  | 'method'
  | 'paid_on'
>;

export interface Membership {
  name: string;
  /** Newest first, like the payments. */
  subscriptions: Subscription[];
  payments: OwnPayment[];
}
