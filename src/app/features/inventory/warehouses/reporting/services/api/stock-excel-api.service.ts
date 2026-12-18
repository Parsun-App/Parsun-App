import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StockPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/stock-pdf-filters.interface';

@Injectable({ providedIn: 'root' })
export class StockExcelApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/reports/inventory/stock/excel';

  getExcel(filters: StockPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.warehouseIds?.length)
      params = params.set('warehouseId', filters.warehouseIds.join(','));
    if (filters.categoryIds?.length)
      params = params.set('categoryId', filters.categoryIds.join(','));
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.lowStock !== undefined) params = params.set('lowStock', String(filters.lowStock));
    if (filters.groupBy) params = params.set('groupBy', filters.groupBy);
    return this.http.get(this.baseUrl, { params, responseType: 'blob' });
  }
}
