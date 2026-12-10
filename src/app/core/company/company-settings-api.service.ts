import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { CompanySettings } from './models/company-settings.model';

@Injectable({ providedIn: 'root' })
export class CompanySettingsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/company/settings`;

  get(): Observable<CompanySettings> {
    return this.http.get<CompanySettings>(this.baseUrl);
  }

  update(data: CompanySettings): Observable<CompanySettings> {
    return this.http.put<CompanySettings>(this.baseUrl, data);
  }
}
