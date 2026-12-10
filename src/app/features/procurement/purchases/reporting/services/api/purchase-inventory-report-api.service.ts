import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PurchaseInventoryReportFilters {
  warehouseIds?: string[];
  categoryIds?: string[];
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class PurchaseInventoryReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/reports/purchases/inventory';

  getPdf(filters: PurchaseInventoryReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/pdf`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  getExcel(filters: PurchaseInventoryReportFilters): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/excel`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  private toParams(filters: PurchaseInventoryReportFilters): HttpParams {
    let params = new HttpParams();
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseId', warehouseId);
    }
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryId', categoryId);
    }
    if (filters.search) params = params.set('search', filters.search);
    return params;
  }
}
