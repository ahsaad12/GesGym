import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Page, Params } from '@shared/api/api.types';
import { Member, MemberDetails, MemberInput, MemberSummary, PlanChoice } from './members.types';

@Injectable({ providedIn: 'root' })
export class MembersApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<Page<MemberSummary>> {
    return this.http.get<Page<MemberSummary>>('/api/members', { params });
  }

  /** The address of a CSV file with all matches. */
  exportUrl(params: Params): string {
    return `/api/members/export?${new HttpParams({ fromObject: params })}`;
  }

  get(id: number): Observable<MemberDetails> {
    return this.http.get<MemberDetails>(`/api/members/${id}`);
  }

  /** Creates a member, or updates one when an id is given. */
  save(input: MemberInput, id?: number): Observable<Member> {
    const answer =
      id === undefined
        ? this.http.post<Data<Member>>('/api/members', input)
        : this.http.put<Data<Member>>(`/api/members/${id}`, input);
    return answer.pipe(map(({ data }) => data));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/members/${id}`);
  }

  plansForSale(): Observable<PlanChoice[]> {
    return this.http
      .get<Data<PlanChoice[]>>('/api/plans')
      .pipe(map(({ data }) => data.filter((plan) => plan.is_active)));
  }

  subscribe(memberId: number, input: { plan_id: number; starts_on: string }): Observable<unknown> {
    return this.http.post(`/api/members/${memberId}/subscriptions`, input);
  }

  deleteSubscription(id: number): Observable<unknown> {
    return this.http.delete(`/api/subscriptions/${id}`);
  }

  deletePayment(id: number): Observable<unknown> {
    return this.http.delete(`/api/payments/${id}`);
  }
}
