import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { FollowUp } from './follow-up.types';

@Injectable({ providedIn: 'root' })
export class FollowUpApi {
  private readonly http = inject(HttpClient);

  /** `days` is how far ahead to look for memberships that end. */
  get(days: number): Observable<FollowUp> {
    return this.http
      .get<Data<FollowUp>>('/api/follow-up', { params: { days } })
      .pipe(map(({ data }) => data));
  }
}
