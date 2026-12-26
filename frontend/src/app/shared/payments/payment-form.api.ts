import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '../api/api.types';
import { Payment, PaymentInput } from './payment.types';

@Injectable({ providedIn: 'root' })
export class PaymentFormApi {
  private readonly http = inject(HttpClient);

  record(subscriptionId: number, input: PaymentInput): Observable<Payment> {
    return this.http
      .post<Data<Payment>>(`/api/subscriptions/${subscriptionId}/payments`, input)
      .pipe(map(({ data }) => data));
  }
}
