import { AbstractControl, ValidationErrors } from '@angular/forms';

/** The server accepts 72 bytes. An Arabic letter takes two. */
export function fitsBcrypt(control: AbstractControl<string>): ValidationErrors | null {
  return new TextEncoder().encode(control.value).length > 72 ? { tooLong: true } : null;
}

/** Without letters and digits that look alike, because people copy it by hand. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** A random first password, such as "k7fm-w2xq-9hpd". */
export function suggestPassword(): string {
  const groups = Array.from({ length: 3 }, () =>
    Array.from({ length: 4 }, () => LETTERS[randomBelow(LETTERS.length)]).join(''),
  );
  return groups.join('-');
}

/** Every number is equally likely: values that would favour the first ones are drawn again. */
function randomBelow(limit: number): number {
  const byte = new Uint8Array(1);
  do crypto.getRandomValues(byte);
  while (byte[0] >= 256 - (256 % limit));
  return byte[0] % limit;
}
