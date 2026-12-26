import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { Membership } from './membership.types';

@Injectable({ providedIn: 'root' })
export class MembershipApi {
  private readonly http = inject(HttpClient);

  /** Of the signed-in client. */
  get(): Observable<Membership> {
    return this.http.get<Data<Membership>>('/api/membership').pipe(map(({ data }) => data));
  }
}
