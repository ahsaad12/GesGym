/** Numbers written without a country code are taken to be Lebanese. */
const COUNTRY_CODE = '961';

/**
 * The number as WhatsApp links need it: country code first, digits only. Null
 * when the text cannot be a phone number.
 */
export function whatsAppNumber(phone: string): string | null {
  const latin = phone.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660));
  let digits = latin.replace(/\D/g, '');

  if (latin.trim().startsWith('+')) {
    // Already complete.
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (!(digits.startsWith(COUNTRY_CODE) && digits.length >= 10)) {
    // Lebanese numbers have 7 or 8 digits after the leading zero.
    const local = digits.replace(/^0/, '');
    if (local.length < 7 || local.length > 8) return null;
    digits = COUNTRY_CODE + local;
  }
  // "+961 03 ..." is a common way to write +961 3 ...
  digits = digits.replace(new RegExp(`^${COUNTRY_CODE}0`), COUNTRY_CODE);

  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** Opens a chat with the text filled in. Nothing is sent until the user presses send. */
export function whatsAppUrl(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
