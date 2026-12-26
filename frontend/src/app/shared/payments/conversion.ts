import { Texts } from '@core/i18n/en';
import { formatMoney } from '../utils/money';
import { Payment } from './payment.types';

/** What a converted payment was worth, or nothing when no conversion was needed. */
export function conversion(
  texts: Texts,
  payment: Pick<Payment, 'amount' | 'currency' | 'exchange_rate'>,
): string {
  if (!payment.exchange_rate) return '';
  return texts.convertedAt(
    formatMoney(payment.amount, payment.currency),
    formatMoney(payment.exchange_rate, 'LBP'),
  );
}
