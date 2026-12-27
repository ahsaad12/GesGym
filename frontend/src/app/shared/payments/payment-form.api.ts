import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '../api/api.types';
import { Debtor, Debts, Payment, PaymentInput } from './payment.types';

@Injectable({ providedIn: 'root' })
export class PaymentFormApi {
  private readonly http = inject(HttpClient);

  debtors(): Observable<Debtor[]> {
    return this.http
      .get<Data<{ unpaid: Debtor[] }>>('/api/follow-up')
      .pipe(map(({ data }) => data.unpaid));
  }

  debts(memberId: number): Observable<Debts> {
    return this.http.get<Debts>(`/api/members/${memberId}`);
  }

  record(subscriptionId: number, input: PaymentInput): Observable<Payment> {
    return this.http
      .post<Data<Payment>>(`/api/subscriptions/${subscriptionId}/payments`, input)
      .pipe(map(({ data }) => data));
  }
}
