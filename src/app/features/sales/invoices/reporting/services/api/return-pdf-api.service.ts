import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface ReturnsReportFilters {
  dateFrom?: string;
  dateTo?: string;
  customerId?: string;
  returnType?: string;
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class ReturnPdfApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/returns`;

  downloadReturnPdf(returnId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${returnId}/pdf`, { responseType: 'blob' });
  }

  downloadReturnsReportPdf(filters: ReturnsReportFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters.customerId) params = params.set('customerId', filters.customerId);
    if (filters.returnType) params = params.set('returnType', filters.returnType);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get(`${this.baseUrl}/pdf`, { responseType: 'blob', params });
  }
}
