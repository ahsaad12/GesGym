import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { jsonBody } from '../json-body';
import { MemberDetails, MemberInput, MemberPage } from '../models/member';

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);

  list(search: string, page: number): Observable<MemberPage> {
    return this.http.get<MemberPage>('/api/members', { params: { search, page } });
  }

  get(id: number): Observable<MemberDetails> {
    return this.http.get<MemberDetails>(`/api/members/${id}`);
  }

  /** Creates a member, or updates one when an id is given. */
  save(input: MemberInput, id?: number): Observable<{ id: number }> {
    return id === undefined
      ? this.http.post<{ id: number }>('/api/members', input)
      : this.http.put<{ id: number }>(`/api/members/${id}`, input);
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/members/${id}`, jsonBody);
  }

  subscribe(memberId: number, planId: number, startsOn: string): Observable<unknown> {
    const body = { plan_id: planId, starts_on: startsOn };
    return this.http.post(`/api/members/${memberId}/subscriptions`, body);
  }

  deleteSubscription(id: number): Observable<unknown> {
    return this.http.delete(`/api/subscriptions/${id}`, jsonBody);
  }
}
