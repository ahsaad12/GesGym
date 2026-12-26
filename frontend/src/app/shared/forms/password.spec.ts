import { suggestPassword } from './password';

describe('suggestPassword', () => {
  it('is long, different each time and easy to copy', () => {
    const passwords = Array.from({ length: 200 }, suggestPassword);
    expect(new Set(passwords).size).toBe(200);
    for (const password of passwords) {
      expect(password).toMatch(/^([a-hjkmnp-z2-9]{4}-){2}[a-hjkmnp-z2-9]{4}$/);
    }
  });
});
