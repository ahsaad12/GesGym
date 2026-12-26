import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { DailyReport } from './reports.types';

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);

  daily(date: string): Observable<DailyReport> {
    return this.http
      .get<Data<DailyReport>>('/api/reports/daily', { params: { date } })
      .pipe(map(({ data }) => data));
  }
}
