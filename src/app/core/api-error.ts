import { HttpErrorResponse } from '@angular/common/http';

/** The API's own explanation when it sent one, otherwise a generic fallback. */
export function apiErrorMessage(error: unknown): string {
  const details = error instanceof HttpErrorResponse ? error.error?.error : undefined;
  if (details?.fields) return Object.values(details.fields).join(' ');
  return typeof details?.message === 'string'
    ? details.message
    : 'Cannot reach the server. Please try again.';
}
