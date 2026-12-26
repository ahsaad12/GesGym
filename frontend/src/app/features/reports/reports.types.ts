import { Payment, PaymentMethod } from '@shared/payments/payment.types';
import { Balance, Currency } from '@shared/utils/money';

export interface NewSubscription {
  id: number;
  member_id: number;
  member_name: string;
  plan_name: string;
  price: number;
  currency: Currency;
  starts_on: string;
  ends_on: string;
}

export interface DailyReport {
  payments: Payment[];
  /** Money received, by payment method. */
  methods: Record<PaymentMethod, Balance>;
  totals: Balance;
  new_subscriptions: NewSubscription[];
  new_members: { id: number; name: string; phone: string }[];
}
