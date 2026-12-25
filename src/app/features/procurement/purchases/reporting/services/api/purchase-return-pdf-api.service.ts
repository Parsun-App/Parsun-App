import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface PurchaseReturnsReportFilters {
  dateFrom?: string;
  dateTo?: string;
  supplierId?: string;
  purchaseId?: string;
  returnType?: string;
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class PurchaseReturnPdfApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/purchase-returns`;

  downloadPurchaseReturnPdf(returnId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${returnId}/pdf`, { responseType: 'blob' });
  }

  downloadPurchaseReturnsReportPdf(filters: PurchaseReturnsReportFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters.supplierId) params = params.set('supplierId', filters.supplierId);
    if (filters.purchaseId) params = params.set('purchaseId', filters.purchaseId);
    if (filters.returnType) params = params.set('returnType', filters.returnType);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get(`${this.baseUrl}/pdf`, { responseType: 'blob', params });
  }
}
