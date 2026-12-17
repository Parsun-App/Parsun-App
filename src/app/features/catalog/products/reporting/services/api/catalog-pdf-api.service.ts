import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/catalog-pdf-filters.interface';

@Injectable({ providedIn: 'root' })
export class CatalogPdfApiService {
  private readonly http = inject(HttpClient);
  private readonly pdfUrl = '/api/reports/inventory/catalog/pdf';
  private readonly excelUrl = '/api/reports/inventory/catalog/excel';

  downloadPdf(filters: CatalogPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds[]', categoryId);
    }
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds[]', warehouseId);
    }
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.groupBy) params = params.set('groupBy', filters.groupBy);
    if (filters.lowStock !== undefined) params = params.set('lowStock', String(filters.lowStock));
    return this.http.get(this.pdfUrl, { params, responseType: 'blob' });
  }

  downloadExcel(filters: CatalogPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds[]', categoryId);
    }
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds[]', warehouseId);
    }
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.groupBy) params = params.set('groupBy', filters.groupBy);
    if (filters.lowStock !== undefined) params = params.set('lowStock', String(filters.lowStock));
    return this.http.get(this.excelUrl, { params, responseType: 'blob' });
  }
}
