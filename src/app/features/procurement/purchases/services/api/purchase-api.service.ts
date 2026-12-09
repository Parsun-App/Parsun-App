import { DocumentListAction } from '@shared/models/document-list-action';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, shareReplay } from 'rxjs';
import { PurchaseList } from '@features/procurement/purchases/models/interfaces/purchase-list.interface';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseCreate } from '@features/procurement/purchases/models/interfaces/purchase-create.interface';
import { PurchaseEdit } from '@features/procurement/purchases/models/interfaces/purchase-edit.interface';
import { PurchaseProduct } from '@features/procurement/purchases/models/interfaces/purchase-product.interface';
import { PurchaseWarehouse } from '@features/procurement/purchases/models/interfaces/purchase-warehouse.interface';
import { PurchaseStatus } from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { ProductList } from '@features/catalog/products/models/interfaces/product-list.interface';
import { LotType } from '@core/units/lot.models';

export interface CancelPurchaseRequest {
  reason: string;
  notes?: string;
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
  supplierName: string;
  supplierRif: string;
  status: string;
  paymentType?: string | null;
  subtotal: number;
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
  notes: string | null;
  subtotal: number;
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
}

@Injectable({ providedIn: 'root' })
export class PurchaseApiService {
  private readonly productApi = inject(ProductApiService);
  private catalogCache$?: Observable<Map<string, ProductList>>;
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/purchases';

  getAll(filters?: PurchaseFilters): Observable<PagedResponse<PurchaseList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.statuses?.length) {
      filters.statuses.forEach((status) => (params = params.append('status', status)));
    }
    if (filters?.dateFrom) params = params.set('fromDate', filters.dateFrom);
    if (filters?.dateTo) params = params.set('toDate', filters.dateTo);
    if (filters?.supplierId) params = params.set('supplierId', filters.supplierId);
    if (filters?.productId) params = params.set('productId', filters.productId);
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
      supplierName: r.supplierName,
      supplierRif: r.supplierRif,
      status: r.status as PurchaseStatus,
      paymentType: r.paymentType ?? null,
      subtotal: r.subtotal,
      createdAt: r.createdAt,
    };
  }

  getById(id: string): Observable<PurchaseDetails> {
    return forkJoin([
      this.http.get<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}`),
      this.productCatalog(),
    ]).pipe(map(([response, catalog]) => this.toPurchaseDetails(response, catalog)));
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

  confirm(id: string): Observable<PurchaseDetails> {
    return this.http
      .put<PurchaseDetailApiResponse>(`${this.baseUrl}/${id}/confirm`, {})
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
    return forkJoin([
      this.http.get<PageResponse<PurchaseProduct>>(`${this.baseUrl}/products`, { params }),
      this.productCatalog(),
    ]).pipe(
      map(([response, catalog]) => ({
        ...response,
        content: response.content.map((product) => this.withCatalogUnits(product, catalog)),
      })),
    );
  }

  getWarehousesForPurchase(): Observable<PurchaseWarehouse[]> {
    return this.http.get<PurchaseWarehouse[]>(`${this.baseUrl}/warehouses`);
  }

  private productCatalog(): Observable<Map<string, ProductList>> {
    if (!this.catalogCache$) {
      this.catalogCache$ = this.productApi.getAllSimple().pipe(
        map((products) => new Map(products.map((product) => [product.id, product]))),
        catchError(() => of(new Map<string, ProductList>())),
        shareReplay(1),
      );
    }
    return this.catalogCache$;
  }

  private withCatalogUnits(product: PurchaseProduct, catalog: Map<string, ProductList>): PurchaseProduct {
    const listed = catalog.get(product.id);
    if (!listed) return product;
    return {
      ...product,
      baseUnit: product.baseUnit ?? listed.baseUnit,
      sellByLot: product.sellByLot ?? listed.sellByLot,
      lotType: product.lotType ?? listed.lotType,
      unitsPerLot: product.unitsPerLot ?? listed.unitsPerLot,
    };
  }

  private toPurchaseDetails(
    r: PurchaseDetailApiResponse,
    catalog: Map<string, ProductList> = new Map(),
  ): PurchaseDetails {
    return {
      id: r.id,
      purchaseNumber: r.purchaseNumber,
      supplierId: r.supplierId,
      supplierName: r.supplierName,
      supplierRif: r.supplierRif,
      createdBy: r.createdBy,
      createdByName: r.createdByName,
      status: r.status as PurchaseStatus,
      notes: r.notes,
      subtotal: r.subtotal,
      lines: r.lines.map((l) => ({
        id: l.id,
        productId: l.productId,
        productName: l.productName,
        productCode: l.productCode,
        quantity: l.quantity,
        unitCost: l.unitCost,
        subtotal: l.subtotal,
        baseUnit: catalog.get(l.productId)?.baseUnit,
        sellByLot: l.sellByLot,
        lotType: (l.lotType as LotType | null) ?? null,
        unitsPerLot: l.unitsPerLot ?? null,
        baseQuantity: l.baseQuantity,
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
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}
