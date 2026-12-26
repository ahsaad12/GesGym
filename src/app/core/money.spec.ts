import { BalancePipe, coverAmount, formatMoney } from './money';

const plain = (text: string) => text.replace(/[\u2066\u2069]/g, '');

describe('money', () => {
  it('formats each currency its own way', () => {
    expect(plain(formatMoney(1234.5, 'USD'))).toBe('1,234.50\u00a0USD');
    expect(plain(formatMoney(2693950, 'LBP'))).toBe('2,693,950\u00a0LBP');
  });

  it('keeps currencies apart in balances', () => {
    const pipe = new BalancePipe();
    expect(plain(pipe.transform({ USD: 5, LBP: 1000 }))).toBe('5.00\u00a0USD + 1,000\u00a0LBP');
    expect(pipe.transform({ USD: 0, LBP: 0 })).toBe('0');
  });

  it('rounds up when converting a debt, like the backend', () => {
    expect(coverAmount(30.1, 'USD', 'LBP', 89500)).toBe(2693950);
    expect(coverAmount(2000000, 'LBP', 'USD', 89500)).toBe(22.35);
    expect(coverAmount(20.05, 'USD', 'USD', 0)).toBe(20.05);
  });
});
