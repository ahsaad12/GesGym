import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { jsonBody } from '../json-body';
import { Plan, PlanInput } from '../models/plan';

@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly http = inject(HttpClient);

  list(): Observable<Plan[]> {
    return this.http.get<{ items: Plan[] }>('/api/plans').pipe(map((r) => r.items));
  }

  /** Creates a plan, or updates one when an id is given. */
  save(input: PlanInput, id?: number): Observable<unknown> {
    return id === undefined
      ? this.http.post('/api/plans', input)
      : this.http.put(`/api/plans/${id}`, input);
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/plans/${id}`, jsonBody);
  }
}
