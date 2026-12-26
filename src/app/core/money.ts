import { Pipe, PipeTransform } from '@angular/core';

export type Currency = 'USD' | 'LBP';
/** Amounts in different currencies are never added together. */
export type Balance = Record<Currency, number>;

const formats: Record<Currency, Intl.NumberFormat> = {
  USD: new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  LBP: new Intl.NumberFormat('en', { maximumFractionDigits: 0 }),
};

/**
 * Such as "30.10 USD", wrapped in marks that keep its order inside Arabic text.
 * The space does not break, so an amount never loses its currency to the next line.
 */
export function formatMoney(amount: number, currency: Currency): string {
  return `\u2066${formats[currency].format(amount)}\u00a0${currency}\u2069`;
}

/**
 * The smallest amount of the other currency that fully covers `amount`.
 * Follows Currency::cover in the backend. `rate` is LBP per USD.
 */
export function coverAmount(amount: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return amount;
  const cents = Math.round(amount * 100);
  return to === 'LBP' ? Math.ceil((cents * rate) / 100) : Math.ceil(cents / rate) / 100;
}

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: number, currency: Currency): string {
    return formatMoney(amount, currency);
  }
}

/** Lists the currencies that are not zero, or "0" when all are. */
@Pipe({ name: 'balance' })
export class BalancePipe implements PipeTransform {
  transform(balance: Balance): string {
    const parts = (Object.keys(formats) as Currency[])
      .filter((currency) => balance[currency] !== 0)
      .map((currency) => formatMoney(balance[currency], currency));
    return parts.join(' + ') || '0';
  }
}
