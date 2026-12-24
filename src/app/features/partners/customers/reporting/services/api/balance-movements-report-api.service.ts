import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { BalanceMovementsReportFilters } from '@features/partners/customers/reporting/models';

@Injectable({ providedIn: 'root' })
export class BalanceMovementsReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/customers/balance-movements`;

  getPdf(filters: BalanceMovementsReportFilters = {}): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/pdf`, {
      responseType: 'blob',
      params: this.buildParams(filters),
    });
  }

  getExcel(filters: BalanceMovementsReportFilters = {}): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/excel`, {
      responseType: 'blob',
      params: this.buildParams(filters),
    });
  }

  private buildParams(filters: BalanceMovementsReportFilters): HttpParams {
    let params = new HttpParams();
    if (filters.customerId) params = params.set('customerId', filters.customerId);
    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters.types?.length) params = params.set('type', filters.types.join(','));
    if (filters.number?.trim()) params = params.set('number', filters.number.trim());
    if (filters.reference?.trim()) params = params.set('reference', filters.reference.trim());
    if (filters.amount !== undefined && filters.amount !== null) {
      params = params.set('amount', String(filters.amount));
    }
    return params;
  }
}
