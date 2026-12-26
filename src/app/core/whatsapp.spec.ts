import { whatsAppNumber, whatsAppUrl } from './whatsapp';

describe('WhatsApp links', () => {
  it('completes Lebanese numbers', () => {
    const same = ['03 123 456', '3123456', '+961 3 123 456', '00961-3-123456', '961 3 123 456'];
    for (const phone of [...same, '+961 03 123 456', '٠٣ ١٢٣ ٤٥٦']) {
      expect(whatsAppNumber(phone)).withContext(phone).toBe('9613123456');
    }
    expect(whatsAppNumber('70 555 111')).toBe('96170555111');
  });

  it('keeps other countries and refuses what is not a number', () => {
    expect(whatsAppNumber('+33 6 12 34 56 78')).toBe('33612345678');
    for (const phone of ['', '123', 'no phone', '+', '03 123 456 / 70 555 111']) {
      expect(whatsAppNumber(phone)).withContext(phone).toBeNull();
    }
  });

  it('encodes the text', () => {
    expect(whatsAppUrl('9613123456', 'a & b\nج')).toBe(
      'https://wa.me/9613123456?text=a%20%26%20b%0A%D8%AC',
    );
  });
});
