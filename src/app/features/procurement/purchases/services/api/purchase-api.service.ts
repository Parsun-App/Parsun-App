import { DocumentListAction } from '@shared/models/document-list-action';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { PurchaseList } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseCreate } from '@features/procurement/purchases/models/interfaces/purchase-create.interface';
import { PurchaseEdit } from '@features/procurement/purchases/models/interfaces/purchase-edit.interface';
import { PurchaseProduct } from '@features/procurement/purchases/models/interfaces/purchase-product.interface';
import { PurchaseWarehouse } from '@features/procurement/purchases/models/interfaces/purchase-warehouse.interface';
import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { LotType } from '@core/units/lot.models';

export interface CancelPurchaseRequest {
  reason: string;
}

export interface ConfirmPurchaseRequest {
  confirmationPassword?: string;
}

export interface PurchaseFilters {
  action?: DocumentListAction;
  search?: string;
  status?: string;
  statuses?: string[];
  dateFrom?: string;
  dateTo?: string;
  supplierId?: string;
  productId?: string;
  categoryId?: string;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export interface PurchaseProductFilters {
  search?: string;
  categoryId?: string;
  composite?: boolean;
  page?: number;
  size?: number;
}

interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

interface PurchaseListApiResponse {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  status: string;
  paymentType?: string | null;
  issueDate?: string;
  dueDate?: string;
  subtotal: number;
  lineCount?: number;
  createdAt: string;
}

interface PurchaseDetailApiResponse {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  supplierRif: string;
  createdBy: string;
  createdByName: string;
  status: string;
  paymentType?: string | null;
  issueDate?: string;
  dueDate?: string;
  notes: string | null;
  subtotal: number;
  returnedTotal?: number;
  totalPaid?: number;
  balance?: number;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  createdAt: string;
  updatedAt: string;
  lines: {
    id: string;
    productId: string;
    productName: string;
    productCode: string;
    quantity: number;
    unitCost: number;
    subtotal: number;
    sellByLot?: boolean;
    lotType?: string | null;
    unitsPerLot?: number | null;
    baseQuantity?: number;
    returnedQuantity?: number;
    allocations: {
      warehouseId: string;
      warehouseName: string;
      warehouseCode?: string;
      allocatedQuantity: number;
    }[];
    stockItems: {
      warehouseId: string;
      warehouseCode: string;
      warehouseName: string;
      quantity: number;
      reserved: number;
      available: number;
    }[];
  }[];
  returns?: {
    id: string;
    returnNumber: string;
    returnType: string;
    reason: string;
    total: number;
    createdBy: string;
    createdByName: string;
    createdAt: string;
    lines: {
      purchaseLineId: string;
      productId: string;
      quantity: number;
      unitCost: number;
      subtotal: number;
      allocations: { warehouseId: string; allocated: number }[];
    }[];
  }[];
}

@Injectable({ providedIn: 'root' })
export class PurchaseApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/purchases';

  getAll(filters?: PurchaseFilters): Observable<PagedResponse<PurchaseList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) {
      params = params.set('status', filters.status);
    } else if (filters?.statuses?.length) {
      filters.statuses.forEach((status) => (params = params.append('status', status)));
    }
    if (filters?.dateFrom) params = params.set('fromDate', filters.dateFrom);
    if (filters?.dateTo) params = params.set('toDate', filters.dateTo);
    if (filters?.supplierId) params = params.set('supplierId', filters.supplierId);
    if (filters?.productId) params = params.set('productId', filters.productId);
    if (filters?.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    params = params.set('page', String(filters?.page ?? 0));
    params = params.set('size', String(filters?.size ?? 10));
    return this.http.get<PagedResponse<PurchaseListApiResponse>>(this.baseUrl, { params }).pipe(
      map((response) => ({
        ...response,
        content: response.content.map((r) => this.toPurchaseList(r)),
      })),
    );
  }

  private toPurchaseList(r: PurchaseListApiResponse): PurchaseList {
    return {
      id: r.id,
      purchaseNumber: r.purchaseNumber,
      supplierId: r.supplierId,
      supplierName: r.supplierName,
      status: r.status as PurchaseStatus,
      paymentType: this.toPaymentType(r.paymentType),
      issueDate: r.issueDate,
      dueDate: r.dueDate,
      subtotal: r.subtotal,
      lineCount: r.lineCount,
      createdAt: r.createdAt,
    };
  }

  getById(id: string): Observable<PurchaseDetails> {
    return this.http
      .get<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}`)
      .pipe(map((response) => this.toPurchaseDetails(response)));
  }

  create(data: PurchaseCreate): Observable<PurchaseDetails> {
    return this.http
      .post<PurchaseDetailApiResponse>(this.baseUrl, data)
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  update(id: string, data: PurchaseEdit): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}`, data)
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  fabricate(id: string): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/fabricate`, {})
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  send(id: string): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/send`, {})
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  receive(id: string): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/receive`, {})
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  confirm(id: string, confirmationPassword?: string): Observable<PurchaseDetails> {
    const body: ConfirmPurchaseRequest =
      confirmationPassword && confirmationPassword.trim()
        ? { confirmationPassword: confirmationPassword.trim() }
        : {};
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/confirm`, body)
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  cancel(id: string, request: CancelPurchaseRequest): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/cancel`, request)
      .pipe(map((r) => this.toPurchaseDetails(r)));
  }

  getProductsForPurchase(
    filters: PurchaseProductFilters,
  ): Observable<PageResponse<PurchaseProduct>> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.composite !== undefined)
      params = params.set('composite', String(filters.composite));
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.size !== undefined) params = params.set('size', String(filters.size));
    return this.http.get<PageResponse<PurchaseProduct>>(`${this.baseUrl}/products`, { params });
  }

  getWarehousesForPurchase(): Observable<PurchaseWarehouse[]> {
    return this.http.get<PurchaseWarehouse[]>(`${this.baseUrl}/warehouses`);
  }

  private toPaymentType(value?: string | null): PurchaseList['paymentType'] {
    return value === 'CASH' || value === 'CREDIT' ? value : null;
  }

  private toPurchaseDetails(r: PurchaseDetailApiResponse): PurchaseDetails {
    return {
      id: r.id,
      purchaseNumber: r.purchaseNumber,
      supplierId: r.supplierId,
      supplierName: r.supplierName,
      supplierRif: r.supplierRif,
      createdBy: r.createdBy,
      createdByName: r.createdByName,
      status: r.status as PurchaseStatus,
      paymentType: this.toPaymentType(r.paymentType) ?? undefined,
      issueDate: r.issueDate,
      dueDate: r.dueDate,
      notes: r.notes,
      subtotal: r.subtotal,
      returnedTotal: r.returnedTotal ?? 0,
      totalPaid: r.totalPaid ?? 0,
      balance: r.balance ?? 0,
      confirmedAt: r.confirmedAt ?? null,
      cancelledAt: r.cancelledAt ?? null,
      cancelledReason: r.cancelledReason ?? null,
      lines: r.lines.map((l) => ({
        id: l.id,
        productId: l.productId,
        productName: l.productName,
        productCode: l.productCode,
        quantity: l.quantity,
        unitCost: l.unitCost,
        subtotal: l.subtotal,
        sellByLot: l.sellByLot,
        lotType: (l.lotType as LotType | null) ?? null,
        unitsPerLot: l.unitsPerLot ?? null,
        baseQuantity: l.baseQuantity,
        returnedQuantity: l.returnedQuantity ?? 0,
        allocations: (l.allocations ?? []).map((a) => ({
          warehouseId: a.warehouseId,
          warehouseName: a.warehouseName,
          warehouseCode: a.warehouseCode ?? '',
          allocatedQuantity: a.allocatedQuantity,
        })),
        stockItems: (l.stockItems ?? []).map((s) => ({
          warehouseId: s.warehouseId,
          warehouseCode: s.warehouseCode,
          warehouseName: s.warehouseName,
          quantity: s.quantity,
          reserved: s.reserved,
          available: s.available,
        })),
      })),
      returns: (r.returns ?? []).map((ret) => ({
        id: ret.id,
        returnNumber: ret.returnNumber,
        returnType: ret.returnType === 'AUTOMATIC' ? 'AUTOMATIC' : 'MANUAL',
        reason: ret.reason,
        total: ret.total,
        createdBy: ret.createdBy,
        createdByName: ret.createdByName,
        createdAt: ret.createdAt,
        lines: (ret.lines ?? []).map((line) => ({
          purchaseLineId: line.purchaseLineId,
          productId: line.productId,
          quantity: line.quantity,
          unitCost: line.unitCost,
          subtotal: line.subtotal,
          allocations: (line.allocations ?? []).map((allocation) => ({
            warehouseId: allocation.warehouseId,
            allocated: allocation.allocated,
          })),
        })),
      })),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}
