import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface PurchasesPdfFilters {
  dateFrom?: string;
  dateTo?: string;
  supplierId?: string;
  statuses?: string[];
  productIds?: string[];
  categoryIds?: string[];
  mode?: 'SIMPLE' | 'DETAILED';
}

@Injectable({
  providedIn: 'root',
})
export class PurchasePdfApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports/purchases`;

  downloadPurchasePdf(purchaseId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${purchaseId}/pdf`, {
      responseType: 'blob',
    });
  }

  downloadPurchasesReportPdf(filters: PurchasesPdfFilters): Observable<Blob> {
    let params = new HttpParams();

    if (filters.dateFrom) {
      params = params.set('dateFrom', filters.dateFrom);
    }
    if (filters.dateTo) {
      params = params.set('dateTo', filters.dateTo);
    }
    if (filters.supplierId) {
      params = params.set('supplierId', filters.supplierId);
    }
    for (const status of filters.statuses ?? []) {
      params = params.append('status', status);
    }
    for (const productId of filters.productIds ?? []) {
      params = params.append('productId', productId);
    }
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryId', categoryId);
    }
    if (filters.mode) {
      params = params.set('mode', filters.mode);
    }

    return this.http.get(`${this.baseUrl}/pdf`, {
      responseType: 'blob',
      params,
    });
  }
}
