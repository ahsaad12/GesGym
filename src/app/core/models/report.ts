import { Balance, Currency } from '../money';
import { Payment, PaymentMethod } from './payment';

export interface DayTotals extends Balance {
  day: string;
}

export interface Dashboard {
  today: string;
  /** `last_day` is null when no backup was found. */
  backup: { last_day: string | null; is_old: boolean };
  received_today: Balance;
  received_month: Balance;
  /** The last 14 days, oldest first. */
  days: DayTotals[];
  members: { total: number; active: number; new_this_month: number };
  /** Memberships that end within 7 days. */
  ending_soon: number;
  unpaid: { members: number; balance: Balance };
}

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
