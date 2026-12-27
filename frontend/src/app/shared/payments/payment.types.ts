import { Balance, Currency } from '../utils/money';

export type PaymentMethod = 'cash' | 'card' | 'transfer';

export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'card', 'transfer'];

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
  member_phone: string;
  plan_name: string;
  /** First and last day of the subscription it pays for. */
  starts_on: string;
  ends_on: string;
  /** Taken off the debt, in the subscription's `currency`. */
  amount: number;
  currency: Currency;
  paid_amount: number;
  paid_currency: Currency;
  exchange_rate: number | null;
  /** Still owed for the subscription after all of its payments, in `currency`. */
  subscription_due: number;
  method: PaymentMethod;
  paid_on: string;
  recorded_by: string | null;
}

export interface Subscription {
  id: number;
  plan_name: string;
  price: number;
  currency: Currency;
  paid: number;
  starts_on: string;
  ends_on: string;
  status: 'upcoming' | 'active' | 'expired';
  /** Private classes in the package. Null for a gym membership. */
  class_count: number | null;
  classes_done: number;
  coach: string | null;
  /** When they were held, newest first. Only for the client. */
  class_days?: string[];
}

/** Someone who owes money. */
export interface Debtor {
  id: number;
  name: string;
  balance: Balance;
}

/** The subscriptions of one member, newest first. */
export interface Debts {
  data: { subscriptions: Subscription[] };
  last_exchange_rate: number | null;
}

/** What is still owed for a subscription. */
export function amountDue(subscription: Subscription): number {
  // Rounding removes floating point noise such as 20.049999999999997.
  return Math.round((subscription.price - subscription.paid) * 100) / 100;
}

/** Adds up what is owed, each currency on its own. */
export function totalDue(subscriptions: Subscription[]): Balance {
  const total: Balance = { USD: 0, LBP: 0 };
  for (const s of subscriptions) total[s.currency] += amountDue(s);
  return total;
}
