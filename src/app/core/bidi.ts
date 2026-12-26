import { Pipe, PipeTransform } from '@angular/core';

/**
 * Wraps a name in invisible marks, so that one written in the other direction
 * cannot reorder the words around it. For sentences and select options; use
 * <bdi> where the name has an element of its own.
 */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}

@Pipe({ name: 'isolate' })
export class IsolatePipe implements PipeTransform {
  transform(text: string): string {
    return isolate(text);
  }
}

// Seven or more Latin or Arabic digits, such as "+961 3 123 456" or "(03) 123-456".
const PHONES = /(\+?\(?[\d٠-٩](?:[ \u00a0()-]{0,2}[\d٠-٩]){6,})/;

/** Splits text around its phone numbers, which end up at the odd positions. */
export function splitPhones(text: string): string[] {
  return text.split(PHONES);
}
