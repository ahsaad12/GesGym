import { Page } from '@shared/api/api.types';
import { Payment, Subscription } from '@shared/payments/payment.types';
import { Balance } from '@shared/utils/money';

interface Option {
  id: number;
  name: string;
}

export interface PaymentPage extends Page<Payment> {
  /** Of all matches, not only this page. */
  totals: Balance;
  /** What occurs in the period, for the filter menus. */
  filters: { plans: Option[]; recorders: Option[] };
}

/** Someone who owes money. */
export interface Debtor {
  id: number;
  name: string;
  balance: Balance;
}

export interface Debts {
  data: { subscriptions: Subscription[] };
  last_exchange_rate: number | null;
}
