import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { FollowUp } from '../models/follow-up';

@Injectable({ providedIn: 'root' })
export class FollowUpService {
  private readonly http = inject(HttpClient);

  /** `days` is how far ahead to look for memberships that end. */
  get(days: number): Observable<FollowUp> {
    return this.http.get<FollowUp>('/api/follow-up', { params: { days } });
  }
}
