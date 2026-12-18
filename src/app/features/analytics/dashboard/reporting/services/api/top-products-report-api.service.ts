import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { TopProductsReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/top-products-report-filters.interface';

@Injectable({ providedIn: 'root' })
export class TopProductsReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/sales/top-products`;

  downloadPdf(filters: TopProductsReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/pdf`, {
      params: this.buildParams(filters),
      responseType: 'blob',
    });
  }

  downloadExcel(filters: TopProductsReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/excel`, {
      params: this.buildParams(filters),
      responseType: 'blob',
    });
  }

  private buildParams(filters: TopProductsReportFilters): HttpParams {
    let params = new HttpParams();

    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds[]', categoryId);
    }
    if (filters.limit && filters.limit > 0) {
      params = params.set('limit', filters.limit);
    }

    return params;
  }
}
