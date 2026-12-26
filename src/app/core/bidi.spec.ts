import { splitPhones } from './bidi';

describe('splitPhones', () => {
  const phones = (text: string) => splitPhones(text).filter((_, index) => index % 2);

  it('finds phone numbers in the ways people write them', () => {
    const numbers = ['03 123 456', '+961 3 123 456', '(03) 123-456', '٠٣ ٧٧٧ ٨٨٨', '03123456'];
    for (const number of numbers) {
      expect(splitPhones(`زوجته ${number}، مساءً`)).toEqual(['زوجته ', number, '، مساءً']);
    }
    expect(phones('03 123 456 أو 70 555 111')).toEqual(['03 123 456', '70 555 111']);
  });

  it('leaves other numbers and separate lines alone', () => {
    expect(phones('3 حصص، 26/12/2026، 50 USD')).toEqual([]);
    expect(phones('1200\n3400')).toEqual([]);
  });
});
