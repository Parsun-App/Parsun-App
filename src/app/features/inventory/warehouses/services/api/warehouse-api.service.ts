import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { DocumentListAction } from '@shared/models/document-list-action';
import { Observable, map } from 'rxjs';
import {
  WarehouseList,
  WarehouseOption,
  WarehouseDetails,
  WarehouseCreate,
  WarehouseUpdate,
  StockEntryRequest,
  StockExitRequest,
  StockAdjustmentRequest,
  StockTransferRequest,
  WarehouseStockItem,
  WarehouseMovementItem,
  MovementFilters,
} from '@features/inventory/warehouses/models/interfaces/warehouse.interfaces';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export interface WarehouseFilters {
  action?: DocumentListAction;
  search?: string;
  active?: boolean;
  page?: number;
  size?: number;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
}

@Injectable({ providedIn: 'root' })
export class WarehouseApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/warehouses';

  getAll(filters?: WarehouseFilters): Observable<PagedResponse<WarehouseList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.active !== undefined) params = params.set('active', String(filters.active));
    if (filters?.page !== undefined) params = params.set('page', String(filters.page));
    if (filters?.size !== undefined) params = params.set('size', String(filters.size));
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    return this.http.get<PagedResponse<WarehouseList>>(this.baseUrl, { params });
  }

  getOptions(active = true): Observable<WarehouseOption[]> {
    const params = new HttpParams().set('active', String(active));
    return this.http.get<WarehouseOption[]>(`${this.baseUrl}/options`, { params });
  }

  getAllSimple(): Observable<WarehouseList[]> {
    return this.getOptions(true).pipe(
      map((options) =>
        options.map((option) => ({
          id: option.id,
          name: option.name,
          active: true,
          deletable: false,
        })),
      ),
    );
  }

  getById(id: string): Observable<WarehouseDetails> {
    return this.http
      .get<WarehouseDetails>(`${this.baseUrl}/${id}`)
      .pipe(map((w) => ({ ...w, stock: w.stock ?? [], recentMovements: w.recentMovements ?? [] })));
  }

  create(data: WarehouseCreate): Observable<WarehouseDetails> {
    return this.http.post<WarehouseDetails>(this.baseUrl, data);
  }

  update(id: string, data: WarehouseUpdate): Observable<WarehouseDetails> {
    return this.http.put<WarehouseDetails>(`${this.baseUrl}/${id}`, data);
  }

  toggleActive(id: string, active: boolean): Observable<WarehouseDetails> {
    return this.http.patch<WarehouseDetails>(`${this.baseUrl}/${id}/active`, { active });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  addEntry(id: string, data: StockEntryRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/stock/entry`, data);
  }

  addExit(id: string, data: StockExitRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/stock/exit`, data);
  }

  adjustStock(id: string, data: StockAdjustmentRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/stock/adjustment`, data);
  }

  transferStock(id: string, data: StockTransferRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/stock/transfer`, data);
  }

  getStock(id: string): Observable<WarehouseStockItem[]> {
    const params = new HttpParams().set('size', '100');
    return this.http
      .get<
        PagedResponse<{
          productId: string;
          productName: string;
          composite: boolean;
          quantity: number;
        }>
      >(`${this.baseUrl}/${id}/stock`, { params })
      .pipe(
        map((res) =>
          (res.content ?? []).map((s) => ({
            productId: s.productId,
            productName: s.productName,
            composite: s.composite,
            quantity: s.quantity,
          })),
        ),
      );
  }

  getMovements(
    id: string,
    filters?: MovementFilters,
  ): Observable<PagedResponse<WarehouseMovementItem>> {
    let params = new HttpParams();
    if (filters?.productId) params = params.set('productId', filters.productId);
    if (filters?.movementType) params = params.set('movementType', filters.movementType);
    if (filters?.page !== undefined) params = params.set('page', String(filters.page));
    if (filters?.size !== undefined) params = params.set('size', String(filters.size));
    return this.http.get<PagedResponse<WarehouseMovementItem>>(`${this.baseUrl}/${id}/movements`, {
      params,
    });
  }
}
