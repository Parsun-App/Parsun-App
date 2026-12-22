import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '@env/environment';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { paymentPayload } from '@shared/utils/payment-form-data';
import { GlobalDebtSummary } from '@features/finance/treasury/receivables/models/interfaces/global-debt-summary.interface';
import { CustomerDebtList } from '@features/finance/treasury/receivables/models/interfaces/customer-debt-list.interface';
import { CustomerDebtSummary } from '@features/finance/treasury/receivables/models/interfaces/customer-debt-summary.interface';
import { CustomerInvoiceDebt } from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';
import {
  PaymentResult,
  BulkPaymentResult,
} from '@features/finance/treasury/receivables/models/interfaces/payment-result.interface';
import {
  CreatePaymentRequest,
  CreatedPaymentResponse,
  PayInvoiceRequest,
  PayCustomerDebtRequest,
  PayPartialDebtRequest,
} from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';
import {
  CreditStatusResponse,
  CreditStatusSummary,
} from '@features/finance/treasury/receivables/models/interfaces/credit-status.interface';

export interface ReceivablesSearchParams {
  page?: number;
  size?: number;
  search?: string;
  sort?: string;
  statuses?: string[];
  paymentType?: string;
  type?: string;
  customerIds?: string[];
  dueStatus?: string;
  returnStatus?: string | string[];
  dateFrom?: string;
  dateTo?: string;
  invoiceId?: string;
  action?: 'PAY_ALL' | 'PAY_PARTIAL' | 'PAY_WITH_VALIDATION' | 'REFUND';
}

@Injectable({ providedIn: 'root' })
export class ReceivablesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/receivables`;

  getGlobalSummary(): Observable<GlobalDebtSummary> {
    return this.http.get<GlobalDebtSummary>(`${this.baseUrl}/summary`);
  }

  searchCustomersWithDebt(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<CustomerDebtList>> {
    let httpParams = this.buildDebtSearchParams(params);
    if (params?.action) httpParams = httpParams.set('action', params.action);
    return this.http.get<PagedResponse<CustomerDebtList>>(`${this.baseUrl}/customers`, {
      params: httpParams,
    });
  }

  private buildDebtSearchParams(params?: ReceivablesSearchParams): HttpParams {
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

  getCustomerDebt(customerId: string): Observable<CustomerDebtSummary> {
    return this.http.get<CustomerDebtSummary>(`${this.baseUrl}/customers/${customerId}`);
  }

  getCustomerInvoices(
    customerId: string,
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<CustomerInvoiceDebt>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<CustomerInvoiceDebt>>(
      `${this.baseUrl}/customers/${customerId}/invoices`,
      { params: httpParams },
    );
  }

  private readonly paymentsBaseUrl = `${environment.apiUrl}/payments`;

  createPayment(request: CreatePaymentRequest): Observable<CreatedPaymentResponse> {
    return this.http.post<CreatedPaymentResponse>(this.paymentsBaseUrl, paymentPayload(request));
  }

  payInvoice(invoiceId: string, request: PayInvoiceRequest): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(
      `${this.paymentsBaseUrl}/invoices/${invoiceId}/pay`,
      paymentPayload(request),
    );
  }

  payAllCustomerDebt(
    customerId: string,
    request: PayCustomerDebtRequest,
  ): Observable<BulkPaymentResult> {
    return this.http.post<BulkPaymentResult>(
      `${this.paymentsBaseUrl}/customers/${customerId}/pay-all`,
      paymentPayload(request),
    );
  }

  payPartialDebt(
    customerId: string,
    request: PayPartialDebtRequest,
  ): Observable<BulkPaymentResult> {
    return this.http.post<BulkPaymentResult>(
      `${this.paymentsBaseUrl}/customers/${customerId}/pay-partial`,
      paymentPayload(request),
    );
  }

  getPendingPayments(params?: ReceivablesSearchParams): Observable<PagedResponse<PendingPayment>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<PendingPayment>>(`${this.baseUrl}/payments/pending`, {
      params: httpParams,
    });
  }

  getPaymentHistory(params?: ReceivablesSearchParams): Observable<PagedResponse<PendingPayment>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<PendingPayment>>(`${this.baseUrl}/payments/history`, {
      params: httpParams,
    });
  }

  listPendingPayments(_action?: 'APPROVE' | 'REJECT'): Observable<PendingPayment[]> {
    return this.getPendingPayments({ page: 0, size: 200 }).pipe(
      map((response) => response.content ?? []),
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

  getCustomerPaymentHistory(
    customerId: string,
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<PendingPayment>> {
    const httpParams = this.buildParams(params);
    return this.http.get<PagedResponse<PendingPayment>>(
      `${this.baseUrl}/customers/${customerId}/payment-history`,
      { params: httpParams },
    );
  }

  getCreditStatus(customerId: string): Observable<CreditStatusResponse> {
    return this.http.get<CreditStatusResponse>(
      `${environment.apiUrl}/customers/${customerId}/credit`,
    );
  }

  getCreditSummary(customerId: string): Observable<CreditStatusSummary> {
    const params = new HttpParams().set('fields', 'summary');
    return this.http.get<CreditStatusSummary>(
      `${environment.apiUrl}/customers/${customerId}/credit`,
      { params },
    );
  }

  private buildParams(params?: ReceivablesSearchParams): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;
    if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
    if (params.size !== undefined) httpParams = httpParams.set('size', params.size.toString());
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.sort) httpParams = httpParams.set('sort', params.sort);
    for (const status of params.statuses ?? []) {
      httpParams = httpParams.append('status[]', status);
    }
    if (params.paymentType) httpParams = httpParams.set('paymentType', params.paymentType);
    if (params.type) httpParams = httpParams.set('type', params.type);
    if (params.customerIds?.length)
      httpParams = httpParams.set('customerIds', params.customerIds.join(','));
    if (params.dueStatus) httpParams = httpParams.set('dueStatus', params.dueStatus);
    const returnStatuses = Array.isArray(params.returnStatus)
      ? params.returnStatus
      : params.returnStatus
        ? [params.returnStatus]
        : [];
    for (const returnStatus of returnStatuses) {
      httpParams = httpParams.append('returnStatus[]', returnStatus);
    }
    if (params.dateFrom) httpParams = httpParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) httpParams = httpParams.set('dateTo', params.dateTo);
    if (params.invoiceId) httpParams = httpParams.set('invoiceId', params.invoiceId);
    return httpParams;
  }
}
