import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Data } from '@shared/api/api.types';
import { Brand } from './brand.types';

@Injectable({ providedIn: 'root' })
export class BrandApi {
  private readonly http = inject(HttpClient);

  /** Works without a login. */
  get(): Observable<Brand> {
    return this.http.get<Data<Brand>>('/api/settings').pipe(map(({ data }) => data));
  }
}
