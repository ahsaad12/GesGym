import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { jsonBody } from '../json-body';
import { Member, MemberInput, MemberPage } from '../models/member';

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);

  list(search: string, page: number): Observable<MemberPage> {
    return this.http.get<MemberPage>('/api/members', { params: { search, page } });
  }

  get(id: number): Observable<Member> {
    return this.http.get<{ member: Member }>(`/api/members/${id}`).pipe(map((r) => r.member));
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
