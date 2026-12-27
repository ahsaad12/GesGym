import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Data, Params } from '@shared/api/api.types';
import { ServerGroup } from '@shared/data-table/server-groups';
import { PaymentPage } from './payments.types';

@Injectable({ providedIn: 'root' })
export class PaymentsApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<PaymentPage> {
    return this.http.get<PaymentPage>('/api/payments', { params });
  }

  /** The size of each group of `group_by`, on all pages. */
  groups(params: Params): Observable<Data<ServerGroup[]>> {
    return this.http.get<Data<ServerGroup[]>>('/api/payments/groups', { params });
  }

  /** The address of a CSV file with all matches. */
  exportUrl(params: Params): string {
    return `/api/payments/export?${new HttpParams({ fromObject: params })}`;
  }
}
