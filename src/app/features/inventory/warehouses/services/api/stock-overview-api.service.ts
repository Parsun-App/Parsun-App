import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export type StockGroupBy = 'NONE' | 'PRODUCT' | 'WAREHOUSE';

export interface StockOverviewFilters {
  groupBy?: StockGroupBy;
  warehouseIds?: string[];
  categoryIds?: string[];
  productIds?: string[];
  withStock?: boolean;
  search?: string;
  page: number;
  size: number;
}

export interface StockOverviewItem {
  id: string;
  warehouseId: string;
  warehouseName: string;
  productId: string;
  productCode: string;
  productName: string;
  categoryId: string | null;
  categoryName: string | null;
  composite: boolean;
  quantity: number;
  reserved: number;
  minimumStock: number;
  available: number;
}

export interface StockOverviewSummary {
  productCount: number;
  warehouseCount: number;
  totalQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface StockOverviewGroup {
  id: string;
  name: string;
  productCode: string | null;
  categoryName: string | null;
  quantity: number;
  reserved: number;
  minimumStock: number;
  available: number;
  productCount: number;
  warehouseCount: number;
  items: StockOverviewItem[];
}

interface StockOverviewCommon {
  summary: StockOverviewSummary;
  warehouses: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}

export type StockOverviewResponse = StockOverviewCommon &
  (
    | { groupBy: 'NONE'; stock: PagedResponse<StockOverviewItem>; groups: null }
    | { groupBy: 'PRODUCT' | 'WAREHOUSE'; stock: null; groups: PagedResponse<StockOverviewGroup> }
  );

@Injectable({ providedIn: 'root' })
export class StockOverviewApiService {
  private readonly http = inject(HttpClient);

  getOverview(filters: StockOverviewFilters): Observable<StockOverviewResponse> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.groupBy) params = params.set('groupBy', filters.groupBy);
    for (const warehouseId of filters.warehouseIds ?? []) {
      params = params.append('warehouseId', warehouseId);
    }
    for (const categoryId of filters.categoryIds ?? []) {
      params = params.append('categoryId', categoryId);
    }
    for (const productId of filters.productIds ?? []) {
      params = params.append('productId', productId);
    }
    if (filters.withStock) params = params.set('withStock', 'true');
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    return this.http.get<StockOverviewResponse>('/api/warehouses/stock', { params });
  }
}
