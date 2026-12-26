import { dayAfter, toIsoDate } from './dates';

describe('dates', () => {
  it('uses the local day, even just after midnight', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });

  it('crosses month and year ends', () => {
    expect(dayAfter('2026-12-31')).toBe('2027-01-01');
    expect(dayAfter('2028-02-28')).toBe('2028-02-29');
  });
});
