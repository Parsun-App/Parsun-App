import { DocumentListAction } from '@shared/models/document-list-action';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { InvoiceList } from '@features/sales/invoices/models/interfaces/invoice-list.interface';
import {
  InvoiceDetails,
  NoteInfo,
} from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import {
  InvoiceBulkCreate,
  InvoiceBulkResponse,
  InvoiceCreate,
} from '@features/sales/invoices/models/interfaces/invoice-create.interface';
import { InvoiceUpdate } from '@features/sales/invoices/models/interfaces/invoice-edit.interface';
import { InvoiceStatus } from '@features/sales/invoices/models/enums/invoice-status.enum';
import { PaymentType } from '@features/sales/invoices/models/enums/payment-type.enum';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { LinkedDocument } from '@shared/models/interfaces/linked-document.interface';

export interface InvoiceFilters {
  action?: DocumentListAction;
  search?: string;
  statuses?: string[];
  returnStatus?: string[];
  customerId?: string;
  paymentType?: string;
  dateFrom?: string;
  dateTo?: string;
  dueStatus?: 'OVERDUE' | 'CURRENT';
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

interface InvoiceListApiResponse {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  status: string;
  statusLabel: string;
  paymentType: string;
  subtotal: number;
  total: number;
  paidAmount: number;
  creditApplied: number;
  debitApplied: number;
  lineCount: number;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: string;
  issueDate?: string;
  dueDate?: string;
  returnedTotal: number;
  returnStatus: string | null;
  overdue: boolean;
}

interface InvoiceDetailApiResponse {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerRif: string;
  createdBy: string;
  createdByName: string;
  orderId: string | null;
  orderNumber: string | null;
  status: string;
  statusLabel: string;
  paymentType: string;
  notes: string | null;
  subtotal: number;
  creditApplied: number;
  debitApplied: number;
  total: number;
  notesList: {
    id: string;
    noteNumber: string;
    type: string;
    amount: number;
    reason: string;
    applicationDate: string;
  }[];
  cancelledAt: string | null;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  issueDate?: string;
  dueDate?: string;
  lines: {
    id: string;
    productId: string;
    productName: string;
    productCode: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    baseUnit?: string;
    sellByLot?: boolean;
    lotType?: string | null;
    unitsPerLot?: number | null;
    baseQuantity?: number;
    warehouseAllocations: {
      id: string;
      warehouseId: string;
      warehouseCode: string;
      warehouseName: string;
      quantity?: number;
      reserved?: number;
      available: number;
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
    returnedQuantity: number;
  }[];
  returnedTotal: number;
  returnStatus: string | null;
  hasLinkedOrders?: boolean;
  hasLinkedQuotes?: boolean;
  linkedOrders?: { id: string; number: string }[];
  linkedQuotes?: { id: string; number: string }[];
  returns: {
    id: string;
    returnNumber: string;
    returnType: string;
    reason: string;
    total: number;
    createdAt: string;
    createdByName: string;
    lines: {
      productId: string;
      productName: string;
      productCode: string;
      quantity: number;
      unitPrice: number;
      subtotal: number;
      allocations: {
        warehouseId: string;
        warehouseName: string;
        allocated: number;
      }[];
    }[];
  }[];
}

@Injectable({ providedIn: 'root' })
export class InvoiceApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/invoices';

  getAll(filters?: InvoiceFilters): Observable<PagedResponse<InvoiceList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.statuses && filters.statuses.length > 0) {
      filters.statuses.forEach((s) => (params = params.append('status[]', s)));
    }
    if (filters?.returnStatus && filters.returnStatus.length > 0) {
      filters.returnStatus.forEach((s) => (params = params.append('returnStatus[]', s)));
    }
    if (filters?.customerId) params = params.set('customerId', filters.customerId);
    if (filters?.paymentType) params = params.set('paymentType', filters.paymentType);
    if (filters?.dateFrom) params = params.set('fromDate', filters.dateFrom);
    if (filters?.dateTo) params = params.set('toDate', filters.dateTo);
    if (filters?.dueStatus) params = params.set('dueStatus', filters.dueStatus);
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    params = params.set('page', String(filters?.page ?? 0));
    params = params.set('size', String(filters?.size ?? 10));
    return this.http.get<PagedResponse<InvoiceListApiResponse>>(this.baseUrl, { params }).pipe(
      map((response) => ({
        ...response,
        content: response.content.map((r) => this.toInvoiceList(r)),
      })),
    );
  }

  private toInvoiceList(r: InvoiceListApiResponse): InvoiceList {
    return {
      id: r.id,
      invoiceNumber: r.invoiceNumber,
      customerId: r.customerId,
      customerName: r.customerName,
      status: r.status as InvoiceStatus,
      statusLabel: r.statusLabel,
      paymentType: r.paymentType as PaymentType,
      subtotal: r.subtotal,
      total: r.total,
      paidAmount: r.paidAmount,
      creditApplied: r.creditApplied ?? 0,
      debitApplied: r.debitApplied ?? 0,
      lineCount: r.lineCount,
      orderId: r.orderId,
      orderNumber: r.orderNumber,
      createdAt: r.createdAt,
      issueDate: r.issueDate,
      dueDate: r.dueDate,
      returnStatus: r.returnStatus as 'PARTIAL' | 'FULL' | null,
      overdue: r.overdue,
    };
  }

  getById(id: string): Observable<InvoiceDetails> {
    return this.http
      .get<InvoiceDetailApiResponse>(`${this.baseUrl}/${id}`)
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  create(data: InvoiceCreate): Observable<InvoiceDetails> {
    return this.http
      .post<InvoiceDetailApiResponse>(this.baseUrl, data)
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  createBulk(data: InvoiceBulkCreate): Observable<InvoiceBulkResponse> {
    return this.http.post<InvoiceBulkResponse>(`${this.baseUrl}/bulk`, data);
  }

  update(id: string, data: InvoiceUpdate): Observable<InvoiceDetails> {
    return this.http
      .put<InvoiceDetailApiResponse>(`${this.baseUrl}/${id}`, data)
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  cancel(id: string, reason: string): Observable<InvoiceDetails> {
    return this.http
      .put<InvoiceDetailApiResponse>(`${this.baseUrl}/${id}/cancel`, { reason })
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  confirm(
    id: string,
    data?: {
      confirmationPassword?: string;
      useBalance?: boolean;
      balanceAmount?: number;
      paymentMethodId?: string;
    },
  ): Observable<InvoiceDetails> {
    return this.http
      .put<InvoiceDetailApiResponse>(`${this.baseUrl}/${id}/confirm`, data ?? {})
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  getLinkedOrders(id: string, page = 0, size = 5): Observable<PagedResponse<LinkedDocument>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size))
      .set('sort', 'createdAt,desc');
    return this.http.get<PagedResponse<LinkedDocument>>(`${this.baseUrl}/${id}/linked-orders`, {
      params,
    });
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

  duplicate(id: string, customerId?: string): Observable<InvoiceDetails> {
    const body = customerId ? { customerId } : {};
    return this.http
      .post<InvoiceDetailApiResponse>(`${this.baseUrl}/${id}/duplicate`, body)
      .pipe(map((r) => this.toInvoiceDetails(r)));
  }

  private toInvoiceDetails(r: InvoiceDetailApiResponse): InvoiceDetails {
    return {
      id: r.id,
      invoiceNumber: r.invoiceNumber,
      customerId: r.customerId,
      customerName: r.customerName,
      customerRif: r.customerRif,
      createdBy: r.createdBy,
      createdByName: r.createdByName,
      orderId: r.orderId,
      orderNumber: r.orderNumber,
      status: r.status as InvoiceStatus,
      statusLabel: r.statusLabel,
      notes: r.notes,
      paymentType: r.paymentType as PaymentType,
      subtotal: r.subtotal,
      creditApplied: r.creditApplied ?? 0,
      debitApplied: r.debitApplied ?? 0,
      total: r.total ?? r.subtotal,
      notesList: (r.notesList ?? []).map((n) => ({
        id: n.id,
        noteNumber: n.noteNumber,
        type: n.type as 'CREDIT' | 'DEBIT',
        amount: n.amount,
        reason: n.reason,
        applicationDate: n.applicationDate,
      })),
      cancelledAt: r.cancelledAt,
      cancelledReason: r.cancelledReason,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      issueDate: r.issueDate,
      dueDate: r.dueDate,
      lines: r.lines.map((l) => ({
        id: l.id,
        productId: l.productId,
        productName: l.productName,
        productCode: l.productCode,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        lineTotal: l.lineTotal,
        baseUnit: l.baseUnit,
        sellByLot: l.sellByLot,
        lotType: l.lotType ?? null,
        unitsPerLot: l.unitsPerLot ?? null,
        baseQuantity: l.baseQuantity,
        warehouseAllocations: l.warehouseAllocations.map((a) => ({
          id: a.id,
          warehouseId: a.warehouseId,
          warehouseCode: a.warehouseCode,
          warehouseName: a.warehouseName,
          quantity: a.quantity ?? 0,
          reserved: a.reserved ?? 0,
          available: a.available,
          allocated: a.allocated,
        })),
        warehouseStocks: l.warehouseStocks?.map((s) => ({
          warehouseId: s.warehouseId,
          warehouseCode: s.warehouseCode,
          warehouseName: s.warehouseName,
          quantity: s.quantity,
          reserved: s.reserved,
          available: s.available,
        })),
        returnedQuantity: l.returnedQuantity ?? 0,
      })),
      returnedTotal: r.returnedTotal ?? 0,
      returnStatus: r.returnStatus as 'PARTIAL' | 'FULL' | null,
      hasLinkedOrders: r.hasLinkedOrders ?? false,
      hasLinkedQuotes: r.hasLinkedQuotes ?? false,
      linkedOrders: (r.linkedOrders ?? []).map((document) => ({
        id: document.id,
        number: document.number,
      })),
      linkedQuotes: (r.linkedQuotes ?? []).map((document) => ({
        id: document.id,
        number: document.number,
      })),
      returns: (r.returns ?? []).map((ret) => ({
        id: ret.id,
        returnNumber: ret.returnNumber,
        returnType: ret.returnType as 'AUTOMATIC' | 'MANUAL',
        reason: ret.reason,
        total: ret.total,
        createdAt: ret.createdAt,
        createdByName: ret.createdByName,
        lines: ret.lines.map((line) => ({
          productId: line.productId,
          productName: line.productName,
          productCode: line.productCode,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          subtotal: line.subtotal,
          allocations: line.allocations.map((a) => ({
            warehouseId: a.warehouseId,
            warehouseName: a.warehouseName,
            allocated: a.allocated,
          })),
        })),
      })),
    };
  }
}
