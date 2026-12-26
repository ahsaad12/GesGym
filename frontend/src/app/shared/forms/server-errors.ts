import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';

import { ApiError } from '../api/api.types';

/**
 * Puts Laravel's 422 messages on the form fields with the same names, until the user
 * changes them. Returns the error if the page still has to show it.
 */
export function showServerErrors(form: FormGroup, error: unknown): unknown {
  const errors =
    error instanceof HttpErrorResponse && error.status === 422
      ? (error.error as ApiError | null)?.errors
      : undefined;
  if (!errors) return error;

  let allShown = true;
  for (const [field, messages] of Object.entries(errors)) {
    const control = form.get(field);
    if (control) {
      control.markAsTouched();
      control.setErrors({ server: messages[0] });
    } else {
      allShown = false;
    }
  }
  return allShown ? null : error;
}
