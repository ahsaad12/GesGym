import { Balance, Currency } from '../money';

export type PaymentMethod = 'cash' | 'card' | 'transfer';

export interface PaymentInput {
  /** Money received, in `currency`. */
  amount: number;
  currency: Currency;
  /** LBP per USD. Null when the subscription has the same currency. */
  exchange_rate: number | null;
  method: PaymentMethod;
  paid_on: string;
}

export interface Payment {
  id: number;
  member_id: number;
  member_name: string;
  plan_name: string;
  /** Taken off the debt, in the subscription's `currency`. */
  amount: number;
  currency: Currency;
  paid_amount: number;
  paid_currency: Currency;
  exchange_rate: number | null;
  method: PaymentMethod;
  paid_on: string;
  recorded_by: string | null;
}

export interface PaymentList {
  items: Payment[];
  totals: Balance;
}
