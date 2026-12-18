import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  PurchaseReturnCreate,
  PurchaseReturnDetail,
  PurchaseReturnList,
  PurchaseReturnType,
} from '@features/procurement/purchases/models';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export interface PurchaseReturnFilters {
  search?: string;
  supplierId?: string;
  purchaseId?: string;
  dateFrom?: string;
  dateTo?: string;
  returnType?: string;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

interface PurchaseReturnListApiResponse {
  id: string;
  returnNumber: string;
  purchaseId: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  returnType: string;
  reason: string;
  total: number;
  lineCount?: number;
  createdAt: string;
}

interface PurchaseReturnDetailApiResponse {
  id: string;
  returnNumber: string;
  purchaseId: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  supplierRif: string;
  returnType: string;
  reason: string;
  total: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  lines: {
    purchaseLineId: string;
    productId: string;
    productName?: string;
    productCode?: string;
    quantity: number;
    unitCost: number;
    subtotal: number;
    allocations: { warehouseId: string; warehouseName?: string; allocated: number }[];
  }[];
}

@Injectable({ providedIn: 'root' })
export class PurchaseReturnApiService {
  private readonly http = inject(HttpClient);

  private baseUrl(purchaseId: string): string {
    return `/api/purchases/${purchaseId}/returns`;
  }

  getAll(
    purchaseId: string,
    filters?: PurchaseReturnFilters,
  ): Observable<PagedResponse<PurchaseReturnList>> {
    let params = new HttpParams();
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.supplierId) params = params.set('supplierId', filters.supplierId);
    if (filters?.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters?.returnType) params = params.set('returnType', filters.returnType);
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    params = params.set('page', String(filters?.page ?? 0));
    params = params.set('size', String(filters?.size ?? 10));
    return this.http
      .get<PagedResponse<PurchaseReturnListApiResponse>>(this.baseUrl(purchaseId), { params })
      .pipe(
        map((response) => ({
          ...response,
          content: response.content.map((item) => this.toList(item)),
        })),
      );
  }

  getById(purchaseId: string, id: string): Observable<PurchaseReturnDetail> {
    return this.http
      .get<PurchaseReturnDetailApiResponse>(`${this.baseUrl(purchaseId)}/${id}`)
      .pipe(map((response) => this.toDetail(response)));
  }

  create(purchaseId: string, data: PurchaseReturnCreate): Observable<PurchaseReturnDetail> {
    return this.http
      .post<PurchaseReturnDetailApiResponse>(this.baseUrl(purchaseId), data)
      .pipe(map((response) => this.toDetail(response)));
  }

  delete(purchaseId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl(purchaseId)}/${id}`);
  }

  private toList(item: PurchaseReturnListApiResponse): PurchaseReturnList {
    return {
      id: item.id,
      returnNumber: item.returnNumber,
      purchaseId: item.purchaseId,
      purchaseNumber: item.purchaseNumber,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      returnType: item.returnType as PurchaseReturnType,
      reason: item.reason,
      total: item.total,
      lineCount: item.lineCount ?? 0,
      createdAt: item.createdAt,
    };
  }

  private toDetail(item: PurchaseReturnDetailApiResponse): PurchaseReturnDetail {
    return {
      id: item.id,
      returnNumber: item.returnNumber,
      purchaseId: item.purchaseId,
      purchaseNumber: item.purchaseNumber,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      supplierRif: item.supplierRif,
      returnType: item.returnType as PurchaseReturnType,
      reason: item.reason,
      total: item.total,
      createdBy: item.createdBy,
      createdByName: item.createdByName,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      lines: (item.lines ?? []).map((line) => ({
        purchaseLineId: line.purchaseLineId,
        productId: line.productId,
        productName: line.productName,
        productCode: line.productCode,
        quantity: line.quantity,
        unitCost: line.unitCost,
        subtotal: line.subtotal,
        allocations: (line.allocations ?? []).map((allocation) => ({
          warehouseId: allocation.warehouseId,
          warehouseName: allocation.warehouseName ?? '',
          allocated: allocation.allocated,
        })),
      })),
    };
  }
}
