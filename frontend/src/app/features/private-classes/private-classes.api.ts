import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data, Params } from '@shared/api/api.types';
import { ServerGroup } from '@shared/data-table/server-groups';
import { Coach, PackageDetails, PackagePage } from './private-classes.types';

@Injectable({ providedIn: 'root' })
export class PrivateClassesApi {
  private readonly http = inject(HttpClient);

  /** A coach gets only their own. */
  list(params: Params): Observable<PackagePage> {
    return this.http.get<PackagePage>('/api/packages', { params });
  }

  /** The size of each group of `group_by`, on all pages. */
  groups(params: Params): Observable<Data<ServerGroup[]>> {
    return this.http.get<Data<ServerGroup[]>>('/api/packages/groups', { params });
  }

  /** The address of a CSV file with all matches. */
  exportUrl(params: Params): string {
    return `/api/packages/export?${new HttpParams({ fromObject: params })}`;
  }

  get(id: number): Observable<PackageDetails> {
    return this.http.get<Data<PackageDetails>>(`/api/packages/${id}`).pipe(map(({ data }) => data));
  }

  record(id: number, heldOn: string): Observable<unknown> {
    return this.http.post(`/api/packages/${id}/classes`, { held_on: heldOn });
  }

  deleteClass(id: number): Observable<unknown> {
    return this.http.delete(`/api/private-classes/${id}`);
  }

  coaches(): Observable<Coach[]> {
    return this.http.get<Data<Coach[]>>('/api/coaches').pipe(map(({ data }) => data));
  }

  changeCoach(id: number, coachId: number): Observable<unknown> {
    return this.http.put(`/api/packages/${id}/coach`, { coach_id: coachId });
  }
}
