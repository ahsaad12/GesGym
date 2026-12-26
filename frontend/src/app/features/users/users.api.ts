import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Page, Params } from '@shared/api/api.types';
import { MemberChoice, User, UserInput } from './users.types';

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);

  list(params: Params): Observable<Page<User>> {
    return this.http.get<Page<User>>('/api/users', { params });
  }

  get(id: number): Observable<User> {
    return this.http.get<Data<User>>(`/api/users/${id}`).pipe(map(({ data }) => data));
  }

  /** Adds a user, or changes one when an id is given. */
  save(input: UserInput, id?: number): Observable<User> {
    const answer =
      id === undefined
        ? this.http.post<Data<User>>('/api/users', input)
        : this.http.put<Data<User>>(`/api/users/${id}`, input);
    return answer.pipe(map(({ data }) => data));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/users/${id}`);
  }

  /** The first members without a login whose name, phone or email matches. */
  membersWithoutLogin(search: string): Observable<MemberChoice[]> {
    const params = {
      without_login: 1,
      per_page: 20,
      ...(search && { search }),
    };
    return this.http
      .get<Page<MemberChoice>>('/api/members', { params })
      .pipe(map(({ data }) => data));
  }

  member(id: number): Observable<MemberChoice> {
    return this.http.get<Data<MemberChoice>>(`/api/members/${id}`).pipe(map(({ data }) => data));
  }
}
