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
    if (filters.warehouseIds?.length)
      params = params.set('warehouseId', filters.warehouseIds.join(','));
    if (filters.productId) params = params.set('productId', filters.productId);
    if (filters.categoryIds?.length)
      params = params.set('categoryId', filters.categoryIds.join(','));
    if (filters.movementTypes?.length)
      params = params.set('movementType', filters.movementTypes.join(','));
    if (filters.from) params = params.set('dateFrom', filters.from);
    if (filters.to) params = params.set('dateTo', filters.to);
    return this.http.get(this.baseUrl, { params, responseType: 'blob' });
  }
}
