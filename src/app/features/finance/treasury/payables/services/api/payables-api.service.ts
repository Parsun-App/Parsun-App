import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '@env/environment';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { paymentPayload } from '@shared/utils/payment-form-data';
import { GlobalPayableSummary } from '@features/finance/treasury/payables/models/interfaces/global-payable-summary.interface';
import { SupplierDebtList } from '@features/finance/treasury/payables/models/interfaces/supplier-debt-list.interface';
import { SupplierDebtSummary } from '@features/finance/treasury/payables/models/interfaces/supplier-debt-summary.interface';
import { SupplierPurchaseDebt } from '@features/finance/treasury/payables/models/interfaces/supplier-purchase-debt.interface';
import { SupplierPayment } from '@features/finance/treasury/payables/models/interfaces/supplier-payment.interface';
import { PaymentResult } from '@features/finance/treasury/payables/models/interfaces/payment-result.interface';
import {
  CreateSupplierPaymentRequest,
  CreatedSupplierPaymentResponse,
  PayPurchaseRequest,
  PaySupplierDebtRequest,
  PayPartialDebtRequest,
} from '@features/finance/treasury/payables/models/interfaces/payment-request.interface';

export interface PayablesSearchParams {
  page?: number;
  size?: number;
  search?: string;
  sort?: string;
  statuses?: string[];
  paymentType?: string;
  dueStatus?: string;
  returnStatus?: string | string[];
  dateFrom?: string;
  dateTo?: string;
  purchaseId?: string;
  includeNonDebt?: boolean;
  action?: 'PAY_ALL' | 'PAY_PARTIAL' | 'PAY_WITH_VALIDATION' | 'REFUND';
}

@Injectable({ providedIn: 'root' })
export class PayablesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/payables`;
  private readonly paymentsBaseUrl = `${environment.apiUrl}/supplier-payments`;

  getGlobalSummary(): Observable<GlobalPayableSummary> {
    return this.http.get<GlobalPayableSummary>(`${this.baseUrl}/summary`);
  }

  searchSuppliersWithDebt(
    params?: PayablesSearchParams,
  ): Observable<PagedResponse<SupplierDebtList>> {
    let httpParams = this.buildDebtSearchParams(params);
    if (params?.action) httpParams = httpParams.set('action', params.action);
    return this.http.get<PagedResponse<SupplierDebtList>>(`${this.baseUrl}/suppliers`, {
      params: httpParams,
    });
  }

  private buildDebtSearchParams(params?: PayablesSearchParams): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;
    if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
    if (params.size !== undefined) httpParams = httpParams.set('size', params.size.toString());
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.sort) httpParams = httpParams.set('sort', params.sort);
    for (const status of params.statuses ?? []) {
      httpParams = httpParams.append('status[]', status);
    }
    const returnStatuses = Array.isArray(params.returnStatus)
      ? params.returnStatus
      : params.returnStatus
        ? [params.returnStatus]
        : [];
    for (const returnStatus of returnStatuses) {
      httpParams = httpParams.append('returnStatus[]', returnStatus);
    }
    if (params.paymentType) httpParams = httpParams.set('paymentType', params.paymentType);
    if (params.dueStatus) httpParams = httpParams.set('dueStatus', params.dueStatus);
    if (params.dateFrom) httpParams = httpParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) httpParams = httpParams.set('dateTo', params.dateTo);
    return httpParams;
  }

  getSupplierDebt(supplierId: string): Observable<SupplierDebtSummary> {
    return this.http.get<SupplierDebtSummary>(`${this.baseUrl}/suppliers/${supplierId}`);
  }

  getSupplierPurchases(
    supplierId: string,
    params?: PayablesSearchParams,
  ): Observable<PagedResponse<SupplierPurchaseDebt>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<SupplierPurchaseDebt>>(
      `${this.baseUrl}/suppliers/${supplierId}/purchases`,
      { params: httpParams },
    );
  }

  getPaymentHistory(params?: PayablesSearchParams): Observable<PagedResponse<SupplierPayment>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<SupplierPayment>>(`${this.baseUrl}/payments/history`, {
      params: httpParams,
    });
  }

  getSupplierPaymentHistory(
    supplierId: string,
    params?: PayablesSearchParams,
  ): Observable<PagedResponse<SupplierPayment>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<SupplierPayment>>(
      `${this.baseUrl}/suppliers/${supplierId}/payment-history`,
      { params: httpParams },
    );
  }

  createPayment(request: CreateSupplierPaymentRequest): Observable<CreatedSupplierPaymentResponse> {
    return this.http.post<CreatedSupplierPaymentResponse>(
      this.paymentsBaseUrl,
      paymentPayload(request),
    );
  }

  payPurchase(purchaseId: string, request: PayPurchaseRequest): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(
      `${this.paymentsBaseUrl}/purchases/${purchaseId}/pay`,
      paymentPayload(request),
    );
  }

  payAllSupplierDebt(
    supplierId: string,
    request: PaySupplierDebtRequest,
  ): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(
      `${this.paymentsBaseUrl}/suppliers/${supplierId}/pay-all`,
      paymentPayload(request),
    );
  }

  payPartialDebt(supplierId: string, request: PayPartialDebtRequest): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(
      `${this.paymentsBaseUrl}/suppliers/${supplierId}/pay-partial`,
      paymentPayload(request),
    );
  }

  listPendingPayments(action?: 'APPROVE' | 'REJECT'): Observable<SupplierPayment[]> {
    return forkJoin({
      payments: this.http
        .get<PagedResponse<SupplierPayment>>(this.paymentsBaseUrl, {
          params: { status: 'PENDING', ...(action ? { action } : {}) },
        })
        .pipe(map((response) => response.content)),
      details: this.getPaymentHistory({ page: 0, size: 100 }).pipe(
        map((response) => response.content ?? []),
        catchError(() => of([])),
      ),
    }).pipe(
      map(({ payments, details }) => {
        const detailsById = new Map(details.map((payment) => [payment.id, payment]));
        return payments.map((payment) => {
          const detail = detailsById.get(payment.id);
          return detail
            ? {
                ...payment,
                ...detail,
                referenceNumber: payment.referenceNumber ?? detail.referenceNumber,
                notes: payment.notes ?? detail.notes,
                voucherUrl: payment.voucherUrl ?? detail.voucherUrl ?? null,
              }
            : payment;
        });
      }),
    );
  }

  loadVoucher(voucherUrl: string): Observable<Blob> {
    return this.http.get(voucherUrl, { responseType: 'blob' });
  }

  approvePayment(id: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.paymentsBaseUrl}/${id}/approve`, { reason });
  }

  rejectPayment(id: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.paymentsBaseUrl}/${id}/reject`, { reason });
  }

  private buildParams(params?: PayablesSearchParams): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;
    if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
    if (params.size !== undefined) httpParams = httpParams.set('size', params.size.toString());
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.sort) httpParams = httpParams.set('sort', params.sort);
    for (const status of params.statuses ?? []) {
      httpParams = httpParams.append('status', status);
    }
    if (params.paymentType) httpParams = httpParams.set('paymentType', params.paymentType);
    if (params.dueStatus) httpParams = httpParams.set('dueStatus', params.dueStatus);
    if (typeof params.returnStatus === 'string' && params.returnStatus)
      httpParams = httpParams.set('returnStatus', params.returnStatus);
    if (params.dateFrom) httpParams = httpParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) httpParams = httpParams.set('dateTo', params.dateTo);
    if (params.purchaseId) httpParams = httpParams.set('purchaseId', params.purchaseId);
    if (params.includeNonDebt !== undefined)
      httpParams = httpParams.set('includeNonDebt', String(params.includeNonDebt));
    return httpParams;
  }
}
