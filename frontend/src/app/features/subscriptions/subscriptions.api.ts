import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Params } from '@shared/api/api.types';
import { ServerGroup } from '@shared/data-table/server-groups';
import { MemberSubscription, SubscriptionChange, SubscriptionPage } from './subscriptions.types';

@Injectable({ providedIn: 'root' })
export class SubscriptionsApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<SubscriptionPage> {
    return this.http.get<SubscriptionPage>('/api/subscriptions', { params });
  }

  /** The size of each group of `group_by`, on all pages. */
  groups(params: Params): Observable<Data<ServerGroup[]>> {
    return this.http.get<Data<ServerGroup[]>>('/api/subscriptions/groups', { params });
  }

  /** The address of a CSV file with all matches. */
  exportUrl(params: Params): string {
    return `/api/subscriptions/export?${new HttpParams({ fromObject: params })}`;
  }

  get(id: number): Observable<MemberSubscription> {
    return this.http
      .get<Data<MemberSubscription>>(`/api/subscriptions/${id}`)
      .pipe(map(({ data }) => data));
  }

  update(id: number, change: SubscriptionChange): Observable<unknown> {
    return this.http.put(`/api/subscriptions/${id}`, change);
  }
}
