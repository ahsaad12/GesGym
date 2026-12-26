import { Balance, Currency } from '../money';
import { Payment } from './payment';

export interface MemberSummary {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  is_active: boolean;
  /** Last day of their latest subscription, or null if they never had one. */
  ends_on: string | null;
  balance: Balance;
}

export interface MemberInput {
  name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  notes: string | null;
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
}

/** What is still owed for a subscription. */
export function amountDue(subscription: Subscription): number {
  // Rounding removes floating point noise such as 20.049999999999997.
  return Math.round((subscription.price - subscription.paid) * 100) / 100;
}

export interface Member extends MemberInput {
  id: number;
  subscriptions: Subscription[];
  payments: Payment[];
}

export interface MemberDetails {
  member: Member;
  /** Rate of the most recent converted payment, to suggest for the next one. */
  last_exchange_rate: number | null;
}

export interface MemberPage {
  items: MemberSummary[];
  total: number;
  page_size: number;
}
