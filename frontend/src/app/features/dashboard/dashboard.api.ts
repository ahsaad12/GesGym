import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { Dashboard } from './dashboard.types';

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);

  get(): Observable<Dashboard> {
    return this.http.get<Data<Dashboard>>('/api/dashboard').pipe(map(({ data }) => data));
  }
}
