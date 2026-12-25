import { DocumentListAction } from '@shared/models/document-list-action';
import { LotType } from '@core/units/lot.models';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import { QuoteDetails } from '@features/sales/quotes/models/interfaces/quote-details.interface';
import { QuoteCreate } from '@features/sales/quotes/models/interfaces/quote-create.interface';
import { QuoteEdit } from '@features/sales/quotes/models/interfaces/quote-edit.interface';
import { QuoteProduct } from '@features/sales/quotes/models/interfaces/quote-product.interface';
import { QuoteWarehouse } from '@features/sales/quotes/models/interfaces/quote-warehouse.interface';
import { QuoteLineDetail } from '@features/sales/quotes/models/interfaces/quote-details.interface';
import { QuoteStatus } from '@features/sales/quotes/models/enums/quote-status.enum';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export interface ConvertToInvoiceRequest {
  paymentType: string;
  confirmationPassword?: string;
  useBalance?: boolean;
  balanceAmount?: number;
  paymentMethodId?: string;
  paymentSplits?: { paymentMethodId?: string; amount: number; referenceNumber?: string }[];
}

export interface CancelQuoteRequest {
  reason: string;
}

export interface QuoteProductFilters {
  customerId: string;
  search?: string;
  categoryId?: string;
  composite?: boolean;
  page?: number;
  size?: number;
}

export interface QuoteFilters {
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


interface QuoteProductByCodeApiResponse {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
  composite: boolean;
  active: boolean;
  photo: string | null;
  customerPrice?: number | null;
  baseUnit?: string;
  sellByLot?: boolean;
  lotType?: string | null;
  unitsPerLot?: number | null;
}

interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

interface QuoteLineApiResponse {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitPrice: number;
  subtotal?: number;
  lineTotal?: number;
  sellByLot?: boolean;
  lotType?: string | null;
  unitsPerLot?: number | null;
  baseUnit?: string;
  baseQuantity?: number;
  allocations: {
    warehouseId: string;
    warehouseName: string;
    warehouseCode?: string;
    allocatedQuantity: number;
  }[];
  warehouseStocks?: {
    warehouseId: string;
    warehouseName: string;
    available: number;
  }[];
}

interface QuoteListApiResponse {
  id: string;
  quoteNumber: string;
  customerName: string;
  customerRif: string;
  status: string;
  expiryDate: string;
  subtotal: number;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  stockAssigned?: boolean;
  lines?: QuoteLineApiResponse[];
}

interface QuoteDetailApiResponse {
  id: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  customerRif: string;
  createdBy: string;
  createdByName: string;
  status: string;
  notes: string | null;
  subtotal: number;
  orderId: string | null;
  orderNumber: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  hasLinkedOrder?: boolean;
  hasLinkedInvoice?: boolean;
  createdAt: string;
  updatedAt: string;
  lines: QuoteLineApiResponse[];
}

interface QuoteConvertedToOrderResponse {
  quoteId: string;
  quoteNumber: string;
  orderId: string;
  orderNumber: string;
}

interface QuoteConvertedToInvoiceResponse {
  quoteId: string;
  quoteNumber: string;
  invoiceId: string;
  invoiceNumber: string;
}

@Injectable({ providedIn: 'root' })
export class QuoteApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/quotes';

  getAll(filters?: QuoteFilters): Observable<PagedResponse<QuoteList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) {
      params = params.set('status', filters.status);
    } else if (filters?.statuses?.length) {
      params = params.set('status', filters.statuses.join(','));
    }
    if (filters?.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params = params.set('dateTo', filters.dateTo);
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
    return this.http.get<PagedResponse<QuoteListApiResponse>>(this.baseUrl, { params }).pipe(
      map((response) => ({
        ...response,
        content: response.content.map((r) => this.toQuoteList(r)),
      })),
    );
  }

  private toQuoteList(r: QuoteListApiResponse): QuoteList {
    return {
      id: r.id,
      quoteNumber: r.quoteNumber,
      customerName: r.customerName,
      customerRif: r.customerRif,
      status: r.status as QuoteStatus,
      subtotal: r.subtotal,
      expiryDate: r.expiryDate,
      createdBy: r.createdBy ?? null,
      createdByName: r.createdByName ?? null,
      createdAt: r.createdAt,
      stockAssigned: !!r.stockAssigned,
      lines: r.lines?.map((line) => this.toQuoteLineDetail(line)),
    };
  }

  getById(id: string): Observable<QuoteDetails> {
    return this.http
      .get<QuoteDetailApiResponse>(`${this.baseUrl}/${id}`)
      .pipe(map((r) => this.toQuoteDetails(r)));
  }

  getLines(id: string): Observable<QuoteLineDetail[]> {
    return this.http
      .get<QuoteLineApiResponse[]>(`${this.baseUrl}/${id}/lines`)
      .pipe(map((lines) => lines.map((line) => this.toQuoteLineDetail(line))));
  }

  create(data: QuoteCreate): Observable<QuoteDetails> {
    return this.http
      .post<QuoteDetailApiResponse>(this.baseUrl, data)
      .pipe(map((r) => this.toQuoteDetails(r)));
  }

  update(id: string, data: QuoteEdit): Observable<QuoteDetails> {
    return this.http
      .put<QuoteDetailApiResponse>(`${this.baseUrl}/${id}`, data)
      .pipe(map((r) => this.toQuoteDetails(r)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  cancel(id: string, request: CancelQuoteRequest): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}/cancel`, request);
  }


  getProductByCode(code: string, customerId?: string): Observable<QuoteProduct> {
    let params = new HttpParams().set('code', code);
    if (customerId) params = params.set('customerId', customerId);
    return this.http
      .get<QuoteProductByCodeApiResponse>('/api/products/by-code', { params })
      .pipe(
        map((product) => ({
          id: product.id,
          code: product.code,
          name: product.name,
          categoryId: product.categoryId,
          categoryName: product.categoryName ?? '',
          composite: product.composite,
          active: product.active,
          photo: product.photo ?? null,
          customerPrice: product.customerPrice ?? 0,
          baseUnit: product.baseUnit,
          sellByLot: product.sellByLot,
          lotType: product.lotType,
          unitsPerLot: product.unitsPerLot,
        })),
      );
  }

  getProductsForQuote(filters: QuoteProductFilters): Observable<PageResponse<QuoteProduct>> {
    let params = new HttpParams().set('customerId', filters.customerId);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.composite !== undefined)
      params = params.set('composite', String(filters.composite));
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.size !== undefined) params = params.set('size', String(filters.size));
    return this.http.get<PageResponse<QuoteProduct>>('/api/products', { params });
  }

  getWarehousesForQuote(customerId: string): Observable<QuoteWarehouse[]> {
    const params = new HttpParams().set('customerId', customerId);
    return this.http.get<QuoteWarehouse[]>(`${this.baseUrl}/warehouses`, { params });
  }

  convertToOrder(id: string): Observable<QuoteConvertedToOrderResponse> {
    return this.http.post<QuoteConvertedToOrderResponse>(
      `${this.baseUrl}/${id}/convert-to-order`,
      {},
    );
  }

  convertToInvoice(
    id: string,
    request: ConvertToInvoiceRequest,
  ): Observable<QuoteConvertedToInvoiceResponse> {
    return this.http.post<QuoteConvertedToInvoiceResponse>(
      `${this.baseUrl}/${id}/convert-to-invoice`,
      request,
    );
  }

  private toQuoteDetails(r: QuoteDetailApiResponse): QuoteDetails {
    return {
      id: r.id,
      quoteNumber: r.quoteNumber,
      customerId: r.customerId,
      customerName: r.customerName,
      customerRif: r.customerRif,
      createdBy: r.createdBy,
      createdByName: r.createdByName,
      status: r.status as QuoteStatus,
      notes: r.notes,
      subtotal: r.subtotal,
      orderId: r.orderId ?? null,
      orderNumber: r.orderNumber ?? null,
      invoiceId: r.invoiceId ?? null,
      invoiceNumber: r.invoiceNumber ?? null,
      hasLinkedOrder: r.hasLinkedOrder ?? false,
      hasLinkedInvoice: r.hasLinkedInvoice ?? false,
      lines: r.lines.map((line) => this.toQuoteLineDetail(line)),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  private toQuoteLineDetail(l: QuoteLineApiResponse): QuoteLineDetail {
    return {
      id: l.id,
      productId: l.productId,
      productName: l.productName,
      productCode: l.productCode,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      subtotal: l.subtotal ?? l.lineTotal ?? Number(l.quantity) * Number(l.unitPrice),
      sellByLot: l.sellByLot,
      lotType: (l.lotType as LotType | null | undefined) ?? null,
      unitsPerLot: l.unitsPerLot ?? null,
      baseUnit: l.baseUnit,
      baseQuantity: l.baseQuantity,
      allocations: (l.allocations ?? []).map((a) => ({
        warehouseId: a.warehouseId,
        warehouseName: a.warehouseName,
        warehouseCode: a.warehouseCode ?? '',
        allocatedQuantity: a.allocatedQuantity,
      })),
      warehouseStocks: l.warehouseStocks?.map((ws) => ({
        warehouseId: ws.warehouseId,
        warehouseName: ws.warehouseName,
        available: ws.available,
      })),
    };
  }
}
