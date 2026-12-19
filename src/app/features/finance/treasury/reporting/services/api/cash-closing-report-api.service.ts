import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { CashClosingReportFilters } from '@features/finance/treasury/reporting/models/interfaces';

@Injectable({ providedIn: 'root' })
export class CashClosingReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/finance/cash-closing`;

  getPdf(filters: CashClosingReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${filters.reportType}/pdf`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  getExcel(filters: CashClosingReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${filters.reportType}/excel`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  private toParams(filters: CashClosingReportFilters): HttpParams {
    let params = new HttpParams();
    if (filters.date) params = params.set('date', filters.date);
    return params;
  }
}
