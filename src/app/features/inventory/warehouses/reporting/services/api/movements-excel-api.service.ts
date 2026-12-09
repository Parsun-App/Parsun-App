import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MovementsPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/movements-pdf-filters.interface';

@Injectable({ providedIn: 'root' })
export class MovementsExcelApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/reports/inventory/movements/excel';

  getExcel(filters: MovementsPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds', warehouseId);
    }
    if (filters.productId) params = params.set('productId', filters.productId);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds', categoryId);
    }
    for (const movementType of filters.movementTypes ?? []) {
      params = params.append('movementType', movementType);
    }
    if (filters.from) params = params.set('dateFrom', filters.from);
    if (filters.to) params = params.set('dateTo', filters.to);
    return this.http.get(this.baseUrl, { params, responseType: 'blob' });
  }
}
