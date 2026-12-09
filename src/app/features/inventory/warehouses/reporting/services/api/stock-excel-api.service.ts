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
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds', warehouseId);
    }
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds', categoryId);
    }
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.lowStock !== undefined) params = params.set('lowStock', String(filters.lowStock));
    return this.http.get(this.baseUrl, { params, responseType: 'blob' });
  }
}
