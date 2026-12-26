import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Params } from '@shared/api/api.types';
import { Debtor, Debts, PaymentPage } from './payments.types';

@Injectable({ providedIn: 'root' })
export class PaymentsApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<PaymentPage> {
    return this.http.get<PaymentPage>('/api/payments', { params });
  }

  /** The address of a CSV file with all matches. */
  exportUrl(params: Params): string {
    return `/api/payments/export?${new HttpParams({ fromObject: params })}`;
  }

  debtors(): Observable<Debtor[]> {
    return this.http
      .get<Data<{ unpaid: Debtor[] }>>('/api/follow-up')
      .pipe(map(({ data }) => data.unpaid));
  }

  debts(memberId: number): Observable<Debts> {
    return this.http.get<Debts>(`/api/members/${memberId}`);
  }
}
