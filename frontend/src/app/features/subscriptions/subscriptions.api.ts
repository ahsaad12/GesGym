import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Params } from '@shared/api/api.types';
import { MemberSubscription, SubscriptionChange, SubscriptionPage } from './subscriptions.types';

@Injectable({ providedIn: 'root' })
export class SubscriptionsApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<SubscriptionPage> {
    return this.http.get<SubscriptionPage>('/api/subscriptions', { params });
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
