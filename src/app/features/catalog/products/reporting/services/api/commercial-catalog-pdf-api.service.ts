import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CommercialCatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/commercial-catalog-pdf-filters.interface';

@Injectable({ providedIn: 'root' })
export class CommercialCatalogPdfApiService {
  private readonly http = inject(HttpClient);
  private readonly pdfUrl = '/api/reports/inventory/commercial-catalog/pdf';
  private readonly excelUrl = '/api/reports/inventory/commercial-catalog/excel';

  downloadPdf(filters: CommercialCatalogPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds[]', categoryId);
    }
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds[]', warehouseId);
    }
    if (filters.showStock !== undefined)
      params = params.set('showStock', String(filters.showStock));
    if (filters.priceTypeId) params = params.set('priceTypeId', filters.priceTypeId);
    if (filters.active !== undefined) params = params.set('active', String(filters.active));
    return this.http.get(this.pdfUrl, { params, responseType: 'blob' });
  }

  downloadExcel(filters: CommercialCatalogPdfFilters): Observable<Blob> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryIds[]', categoryId);
    }
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseIds[]', warehouseId);
    }
    if (filters.showStock !== undefined)
      params = params.set('showStock', String(filters.showStock));
    if (filters.priceTypeId) params = params.set('priceTypeId', filters.priceTypeId);
    if (filters.active !== undefined) params = params.set('active', String(filters.active));
    return this.http.get(this.excelUrl, { params, responseType: 'blob' });
  }
}
