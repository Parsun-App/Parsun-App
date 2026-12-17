import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { DocumentListAction } from '@shared/models/document-list-action';
import { Observable, map } from 'rxjs';
import {
  DebitNoteList,
  DebitNoteDetail,
  DebitNoteCreate,
} from '@features/sales/invoices/models/interfaces/debit-note.interface';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export interface DebitNoteFilters {
  action?: DocumentListAction;
  search?: string;
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

interface DebitNoteListApiResponse {
  id: string;
  noteNumber: string;
  customerId: string;
  customerName: string;
  invoiceNumber: string;
  amount: number;
  createdAt: string;
}

interface DebitNoteDetailApiResponse {
  id: string;
  noteNumber: string;
  customerId: string;
  customerName: string;
  customerRif: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  reason: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class DebitNoteApiService {
  private readonly http = inject(HttpClient);

  private baseUrl(invoiceId: string): string {
    return `/api/invoices/${invoiceId}/debit-notes`;
  }

  getAll(invoiceId: string, filters?: DebitNoteFilters): Observable<PagedResponse<DebitNoteList>> {
    let params = new HttpParams();
    if (filters?.action) params = params.set('action', filters.action);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.customerId) params = params.set('customerId', filters.customerId);
    if (filters?.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters?.orderBy) params = params.set('orderBy', filters.orderBy);
    if (filters?.orderDir) params = params.set('orderDir', filters.orderDir);
    params = params.set('page', String(filters?.page ?? 0));
    params = params.set('size', String(filters?.size ?? 10));
    return this.http
      .get<PagedResponse<DebitNoteListApiResponse>>(this.baseUrl(invoiceId), { params })
      .pipe(
        map((response) => ({
          ...response,
          content: response.content.map((r) => this.toList(r)),
        })),
      );
  }

  getById(invoiceId: string, id: string): Observable<DebitNoteDetail> {
    return this.http
      .get<DebitNoteDetailApiResponse>(`${this.baseUrl(invoiceId)}/${id}`)
      .pipe(map((r) => this.toDetail(r)));
  }

  create(invoiceId: string, data: DebitNoteCreate): Observable<DebitNoteDetail> {
    return this.http
      .post<DebitNoteDetailApiResponse>(this.baseUrl(invoiceId), data)
      .pipe(map((r) => this.toDetail(r)));
  }

  delete(invoiceId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl(invoiceId)}/${id}`);
  }

  private toList(r: DebitNoteListApiResponse): DebitNoteList {
    return {
      id: r.id,
      noteNumber: r.noteNumber,
      customerId: r.customerId,
      customerName: r.customerName,
      invoiceNumber: r.invoiceNumber,
      amount: r.amount,
      createdAt: r.createdAt,
    };
  }

  private toDetail(r: DebitNoteDetailApiResponse): DebitNoteDetail {
    return {
      id: r.id,
      noteNumber: r.noteNumber,
      customerId: r.customerId,
      customerName: r.customerName,
      customerRif: r.customerRif,
      invoiceId: r.invoiceId,
      invoiceNumber: r.invoiceNumber,
      amount: r.amount,
      reason: r.reason,
      createdBy: r.createdBy,
      createdByName: r.createdByName,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}
