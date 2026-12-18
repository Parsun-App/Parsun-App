import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { SalesReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/sales-report-filters.interface';

@Injectable({ providedIn: 'root' })
export class SalesReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/sales`;

  downloadPdf(filters: SalesReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/pdf`, {
      params: this.buildParams(filters),
      responseType: 'blob',
    });
  }

  downloadExcel(filters: SalesReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/excel`, {
      params: this.buildParams(filters),
      responseType: 'blob',
    });
  }

  private buildParams(filters: SalesReportFilters): HttpParams {
    let params = new HttpParams();

    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters.limit && filters.limit > 0) {
      params = params.set('limit', filters.limit);
    }

    for (const customerId of filters.customerIds ?? []) {
      params = params.append('customerIds[]', customerId);
    }

    return params;
  }
}
