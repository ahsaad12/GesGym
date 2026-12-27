import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Brand } from '@core/brand/brand.types';
import { Data } from '@shared/api/api.types';
import { SettingsInput } from './settings.types';

@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly http = inject(HttpClient);

  save({ name, logo, removeLogo }: SettingsInput): Observable<Brand> {
    const body = new FormData();
    body.set('name', name);
    if (logo) body.set('logo', logo);
    else if (removeLogo) body.set('remove_logo', '1');
    return this.http.post<Data<Brand>>('/api/settings', body).pipe(map(({ data }) => data));
  }
}
