import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CompanyUnits,
  UnitPreset,
  UpdateCompanyUnits,
} from '@core/units/models/unit.models';

@Injectable({ providedIn: 'root' })
export class CompanyUnitsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/company/units';

  get(): Observable<CompanyUnits> {
    return this.http.get<CompanyUnits>(this.baseUrl);
  }

  presets(): Observable<UnitPreset[]> {
    return this.http.get<UnitPreset[]>(`${this.baseUrl}/presets`);
  }

  update(data: UpdateCompanyUnits): Observable<CompanyUnits> {
    return this.http.put<CompanyUnits>(this.baseUrl, data);
  }
}
