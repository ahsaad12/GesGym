import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { jsonBody } from '../json-body';
import { Payment, PaymentInput, PaymentList } from '../models/payment';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);

  list(from: string, to: string): Observable<PaymentList> {
    return this.http.get<PaymentList>('/api/payments', { params: { from, to } });
  }

  create(subscriptionId: number, input: PaymentInput): Observable<Payment> {
    return this.http
      .post<{ payment: Payment }>(`/api/subscriptions/${subscriptionId}/payments`, input)
      .pipe(map((r) => r.payment));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/payments/${id}`, jsonBody);
  }
}
