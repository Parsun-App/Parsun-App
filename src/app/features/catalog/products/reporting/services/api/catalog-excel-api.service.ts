import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/catalog-pdf-filters.interface';

@Injectable({ providedIn: 'root' })
export class CatalogExcelApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/reports/inventory/catalog/excel';

  downloadExcel(filters: CatalogPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    filters.categoryIds?.forEach((id) => (params = params.append('categoryIds[]', id)));
    filters.warehouseIds?.forEach((id) => (params = params.append('warehouseIds[]', id)));
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.groupBy) params = params.set('groupBy', filters.groupBy);
    return this.http.get(this.baseUrl, { params, responseType: 'blob' });
  }
}
