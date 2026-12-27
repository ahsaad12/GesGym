import { Page } from '@shared/api/api.types';
import { Payment } from '@shared/payments/payment.types';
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
