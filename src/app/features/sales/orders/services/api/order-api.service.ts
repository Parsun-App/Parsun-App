import { DocumentListAction } from '@shared/models/document-list-action';
import { LotType } from '@core/units/lot.models';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { OrderList } from '@features/sales/orders/models/interfaces/order-list.interface';
import { OrderDetails } from '@features/sales/orders/models/interfaces/order-details.interface';
import { OrderCreate } from '@features/sales/orders/models/interfaces/order-create.interface';
import { OrderEdit } from '@features/sales/orders/models/interfaces/order-edit.interface';
import { OrderProduct } from '@features/sales/orders/models/interfaces/order-product.interface';
import { OrderItemDetail } from '@features/sales/orders/models/interfaces/order-details.interface';
import { OrderStatus } from '@features/sales/orders/models/enums/order-status.enum';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { LinkedDocument } from '@shared/models/interfaces/linked-document.interface';

export interface ConvertToInvoiceRequest {
  paymentType: string;
  confirmationPassword?: string;
  useBalance?: boolean;
  balanceAmount?: number;
  paymentMethodId?: string;
  paymentSplits?: { paymentMethodId?: string; amount: number; referenceNumber?: string }[];
}

export interface OrderProductFilters {
  customerId: string;
  customerIds?: string[];
  search?: string;
  categoryId?: string;
  composite?: boolean;
  withStock?: boolean;
  page?: number;
  size?: number;
}

interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export interface OrderFilters {
  action?: DocumentListAction;
  search?: string;
  status?: string;
  statuses?: string[];
  dateFrom?: string;
  dateTo?: string;
  customerId?: string;
  productId?: string;
  categoryId?: string;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
  includeLines?: boolean;
  page?: number;
  size?: number;
}

interface OrderLineApiResponse {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sellByLot?: boolean;
  lotType?: string | null;
  unitsPerLot?: number | null;
  baseUnit?: string;
  baseQuantity?: number;
  warehouseAllocations?: {
    warehouseId: string;
    warehouseCode: string;
    warehouseName: string;
    availableStock: number;
    allocated: number;
  }[];
  warehouseStocks?: {
    warehouseId: string;
    warehouseCode: string;
    warehouseName: string;
    quantity: number;
    reserved: number;
    available: number;
  }[];
}

interface OrderListApiResponse {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  status: string;
  deliveryDate: string;
  subtotal: number;
  lineCount: number;
  invoiceId: string | null;
  createdAt: string;
  stockAssigned?: boolean;
  lines?: OrderLineApiResponse[];
}

interface OrderDetailApiResponse {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerRif: string;
  createdBy: string;
  createdByName: string;
  status: string;
  deliveryDate: string;
  notes: string | null;
  subtotal: number;
  invoiceId: string | null;
  invoiceNumber: string | null;
  cancelledAt: string | null;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  creditLimit?: number;
  availableCredit?: number;
  hasLinkedQuotes?: boolean;
  hasLinkedInvoices?: boolean;
  lines: OrderLineApiResponse[];
}

@Injectable({ providedIn: 'root' })
export class OrderApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/orders';

  getAll(filters?: OrderFilters): Observable<PagedResponse<OrderList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) {
      params = params.set('status', filters.status);
    } else if (filters?.statuses?.length) {
      params = params.set('status', filters.statuses.join(','));
    }
    if (filters?.dateFrom) params = params.set('fromDate', filters.dateFrom);
    if (filters?.dateTo) params = params.set('toDate', filters.dateTo);
    if (filters?.customerId) params = params.set('customerId', filters.customerId);
    if (filters?.productId) params = params.set('productId', filters.productId);
    if (filters?.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    if (filters?.includeLines !== undefined) {
      params = params.set('includeLines', String(filters.includeLines));
    }
    params = params.set('page', String(filters?.page ?? 0));
    params = params.set('size', String(filters?.size ?? 10));
    return this.http.get<PagedResponse<OrderListApiResponse>>(this.baseUrl, { params }).pipe(
      map((response) => ({
        ...response,
        content: response.content.map((r) => this.toOrderList(r)),
      })),
    );
  }

  private toOrderList(r: OrderListApiResponse): OrderList {
    return {
      id: r.id,
      orderNumber: r.orderNumber,
      customerId: r.customerId,
      customerAlias: r.customerName,
      status: r.status as OrderStatus,
      totalAmount: r.subtotal,
      createdAt: r.createdAt,
      stockAssigned: !!r.stockAssigned,
      lines: r.lines?.map((line) => this.toOrderItemDetail(line)),
    };
  }

  getById(id: string): Observable<OrderDetails> {
    return this.http
      .get<OrderDetailApiResponse>(`${this.baseUrl}/${id}`)
      .pipe(map((r) => this.toOrderDetails(r)));
  }

  getLinkedQuotes(id: string, page = 0, size = 5): Observable<PagedResponse<LinkedDocument>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size))
      .set('sort', 'createdAt,desc');
    return this.http.get<PagedResponse<LinkedDocument>>(`${this.baseUrl}/${id}/linked-quotes`, {
      params,
    });
  }

  getLinkedInvoices(id: string, page = 0, size = 5): Observable<PagedResponse<LinkedDocument>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size))
      .set('sort', 'createdAt,desc');
    return this.http.get<PagedResponse<LinkedDocument>>(`${this.baseUrl}/${id}/linked-invoices`, {
      params,
    });
  }

  getLines(id: string): Observable<OrderItemDetail[]> {
    return this.http
      .get<OrderLineApiResponse[]>(`${this.baseUrl}/${id}/lines`)
      .pipe(map((lines) => lines.map((line) => this.toOrderItemDetail(line))));
  }

  create(data: OrderCreate): Observable<OrderDetails> {
    return this.http
      .post<OrderDetailApiResponse>(this.baseUrl, data)
      .pipe(map((r) => this.toOrderDetails(r)));
  }

  update(id: string, data: OrderEdit): Observable<OrderDetails> {
    return this.http
      .put<OrderDetailApiResponse>(`${this.baseUrl}/${id}`, data)
      .pipe(map((r) => this.toOrderDetails(r)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  confirm(id: string): Observable<OrderDetails> {
    return this.http
      .put<OrderDetailApiResponse>(`${this.baseUrl}/${id}/confirm`, {})
      .pipe(map((r) => this.toOrderDetails(r)));
  }

  convertToInvoice(id: string, request: ConvertToInvoiceRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/convert-to-invoice`, request);
  }

  cancel(id: string, reason: string): Observable<OrderDetails> {
    return this.http
      .put<OrderDetailApiResponse>(`${this.baseUrl}/${id}/cancel`, { reason })
      .pipe(map((r) => this.toOrderDetails(r)));
  }

  getProductsForOrder(filters: OrderProductFilters): Observable<PageResponse<OrderProduct>> {
    let params = new HttpParams().set('customerId', filters.customerId);
    for (const customerId of filters.customerIds ?? []) {
      params = params.append('customerIds', customerId);
    }
    if (filters.search) params = params.set('search', filters.search);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.composite !== undefined)
      params = params.set('composite', String(filters.composite));
    if (filters.withStock !== undefined)
      params = params.set('withStock', String(filters.withStock));
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.size !== undefined) params = params.set('size', String(filters.size));
    return this.http.get<PageResponse<OrderProduct>>('/api/products', { params });
  }

  private toOrderDetails(r: OrderDetailApiResponse): OrderDetails {
    return {
      id: r.id,
      orderNumber: r.orderNumber,
      customerId: r.customerId,
      customerAlias: r.customerName,
      customerLegalName: r.customerRif,
      status: r.status as OrderStatus,
      notes: r.notes,
      totalAmount: r.subtotal,
      invoiceId: r.invoiceId ?? null,
      invoiceNumber: r.invoiceNumber ?? null,
      hasLinkedQuotes: r.hasLinkedQuotes ?? false,
      hasLinkedInvoices: r.hasLinkedInvoices ?? false,
      creditLimit: r.creditLimit,
      availableCredit: r.availableCredit,
      items: r.lines.map((line) => this.toOrderItemDetail(line)),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  private toOrderItemDetail(l: OrderLineApiResponse): OrderItemDetail {
    return {
      id: l.id,
      productId: l.productId,
      productName: l.productName,
      productCode: l.productCode,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      subtotal: l.lineTotal,
      sellByLot: l.sellByLot,
      lotType: (l.lotType as LotType | null | undefined) ?? null,
      unitsPerLot: l.unitsPerLot ?? null,
      baseUnit: l.baseUnit,
      baseQuantity: l.baseQuantity,
      warehouseAllocations: (l.warehouseAllocations ?? []).map((a) => ({
        warehouseId: a.warehouseId,
        warehouseCode: a.warehouseCode,
        warehouseName: a.warehouseName,
        available: a.availableStock,
        allocated: a.allocated,
      })),
      warehouseStocks: (l.warehouseStocks ?? []).map((s) => ({
        warehouseId: s.warehouseId,
        warehouseCode: s.warehouseCode,
        warehouseName: s.warehouseName,
        quantity: s.quantity,
        reserved: s.reserved,
        available: s.available,
      })),
    };
  }
}
